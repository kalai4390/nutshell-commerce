"""Order + payment service. Creates orders, Stripe PaymentIntents, and handles
webhook-driven fulfillment idempotently."""
import logging
import uuid
from decimal import Decimal
from typing import Optional

import stripe
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.models import (
    Cart, InventoryMovement, InventoryReason, Order, OrderItem, OrderStatus,
    ProductVariant, Shipment,
)
from app.services import cart as cart_svc

log = logging.getLogger("payments")
stripe.api_key = settings.STRIPE_SECRET_KEY or "sk_test_placeholder"


def _stripe_configured() -> bool:
    """True only when a real-looking Stripe secret key is set.

    Placeholder values from .env.example (e.g. ``sk_test_...``) are treated as
    "not configured" so local dev falls back to the mock PaymentIntent path
    instead of making (and failing) a real Stripe API call.
    """
    key = (settings.STRIPE_SECRET_KEY or "").strip()
    if not key:
        return False
    if not (key.startswith("sk_test_") or key.startswith("sk_live_")):
        return False
    # Real Stripe keys are long (>30 chars); placeholders end in "..."
    if key.endswith("...") or len(key) < 30:
        return False
    return True


async def create_order_from_cart(
    db: AsyncSession,
    *,
    cart: Cart,
    user_id: uuid.UUID | None,
    guest_email: str | None,
    guest_phone: str | None,
    address: dict,
) -> Order:
    if not cart.items:
        raise ValueError("cart is empty")
    if not user_id and not guest_email:
        raise ValueError("either user_id or guest_email is required")

    totals = await cart_svc.cart_totals(db, cart)

    # Verify stock and snapshot prices
    variants = {
        v.id: v
        for v in (
            await db.scalars(
                select(ProductVariant)
                .where(ProductVariant.id.in_([uuid.UUID(i["variant_id"]) for i in totals["items"]]))
                .options(selectinload(ProductVariant.product))
            )
        ).all()
    }
    for it in totals["items"]:
        v = variants[uuid.UUID(it["variant_id"])]
        if v.stock_qty < it["qty"]:
            raise ValueError(f"insufficient stock for {v.product.sku}: have {v.stock_qty}, need {it['qty']}")

    order = Order(
        user_id=user_id,
        guest_email=guest_email,
        guest_phone=guest_phone,
        address_snapshot=address,
        status=OrderStatus.PLACED,
        subtotal_inr=Decimal(str(totals["subtotal_inr"])),
        shipping_inr=Decimal(str(totals["shipping_inr"])),
        tax_inr=Decimal(str(totals["tax_inr"])),
        total_inr=Decimal(str(totals["total_inr"])),
    )
    db.add(order)
    await db.flush()

    for it in totals["items"]:
        v = variants[uuid.UUID(it["variant_id"])]
        db.add(OrderItem(
            order_id=order.id,
            variant_id=v.id,
            sku_snapshot=v.product.sku,
            name_snapshot=v.product.name,
            pack_size_g=v.pack_size_g,
            qty=it["qty"],
            unit_price_inr=Decimal(str(it["unit_price_inr"])),
        ))

    # Stripe PaymentIntent — amount in smallest unit (paise for INR)
    if _stripe_configured():
        intent = stripe.PaymentIntent.create(
            amount=int(round(totals["total_inr"] * 100)),
            currency="inr",
            automatic_payment_methods={"enabled": True},
            metadata={"order_id": str(order.id)},
        )
        order.stripe_payment_intent_id = intent.id
    else:
        # Local mock: treat as already-paid for dev convenience when no Stripe key configured
        order.stripe_payment_intent_id = f"mock_pi_{order.id.hex[:16]}"
        log.warning("no STRIPE_SECRET_KEY — created mock PaymentIntent for order %s", order.id)

    await db.flush()
    return order


async def get_client_secret(order: Order) -> Optional[str]:
    if not _stripe_configured() or not order.stripe_payment_intent_id:
        return None
    if order.stripe_payment_intent_id.startswith("mock_pi_"):
        return None
    intent = stripe.PaymentIntent.retrieve(order.stripe_payment_intent_id)
    return intent.client_secret


def verify_webhook(payload: bytes, sig_header: str) -> stripe.Event:
    if not settings.STRIPE_WEBHOOK_SECRET:
        raise ValueError("STRIPE_WEBHOOK_SECRET not configured")
    return stripe.Webhook.construct_event(payload, sig_header, settings.STRIPE_WEBHOOK_SECRET)


async def mark_order_paid(db: AsyncSession, *, payment_intent_id: str, event_id: str) -> Order | None:
    """Idempotent on event_id and PaymentIntent state."""
    order = await db.scalar(
        select(Order)
        .where(Order.stripe_payment_intent_id == payment_intent_id)
        .options(selectinload(Order.items))
    )
    if not order:
        log.warning("webhook for unknown payment_intent %s", payment_intent_id)
        return None

    event_ids = list(order.stripe_event_ids or [])
    if event_id in event_ids:
        log.info("duplicate webhook event %s for order %s — ignoring", event_id, order.id)
        return order
    event_ids.append(event_id)
    order.stripe_event_ids = event_ids

    if order.status not in (OrderStatus.PLACED,):
        # Already advanced past PLACED — append event id but don't re-decrement stock
        await db.flush()
        return order

    # Decrement stock + create inventory movements
    for item in order.items:
        v = await db.scalar(select(ProductVariant).where(ProductVariant.id == item.variant_id))
        if not v:
            continue
        v.stock_qty = max(0, v.stock_qty - item.qty)
        db.add(InventoryMovement(
            variant_id=v.id, delta=-item.qty, reason=InventoryReason.order, ref_id=order.id,
            note=f"order {order.id}",
        ))

    order.status = OrderStatus.CONFIRMED

    # Create shipment placeholder; tracking simulation enqueued by router after commit
    if not order.shipment:
        shp = Shipment(
            order_id=order.id,
            awb=f"AWB{order.id.hex[:12].upper()}",
            current_status=OrderStatus.CONFIRMED,
        )
        db.add(shp)

    await db.flush()
    return order


async def cancel_anon_or_user_cart_after_checkout(
    db: AsyncSession, *, cart: Cart
) -> None:
    """Empty the cart that was just checked out (don't delete the cart row — keeps user_id link)."""
    for item in list(cart.items):
        await db.delete(item)
    await db.flush()
