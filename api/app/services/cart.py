"""Cart service — handles both anonymous (anon_id cookie) and authenticated (user_id) carts,
plus merging anon → user carts on login."""
import uuid
from typing import Iterable

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Cart, CartItem, ProductVariant


async def get_or_create_cart(
    db: AsyncSession, *, user_id: uuid.UUID | None = None, anon_id: uuid.UUID | None = None
) -> Cart:
    if not user_id and not anon_id:
        raise ValueError("must provide user_id or anon_id")
    if user_id and anon_id:
        # User is authenticated AND has an anon cookie — prefer the user cart, merge happens elsewhere
        anon_id = None
    where = (Cart.user_id == user_id) if user_id else (Cart.anon_id == anon_id)
    cart = await db.scalar(select(Cart).where(where).options(selectinload(Cart.items)))
    if cart:
        return cart
    cart = Cart(user_id=user_id, anon_id=anon_id)
    cart.items = []  # initialize collection so async code can read it without lazy-load
    db.add(cart)
    await db.flush()
    return cart


async def add_item(db: AsyncSession, cart: Cart, *, variant_id: uuid.UUID, qty: int) -> Cart:
    variant = await db.scalar(select(ProductVariant).where(ProductVariant.id == variant_id))
    if not variant:
        raise ValueError("variant not found")
    if qty < 1:
        raise ValueError("qty must be >= 1")

    existing = next((i for i in cart.items if i.variant_id == variant_id), None)
    if existing:
        existing.qty = existing.qty + qty
    else:
        db.add(CartItem(cart_id=cart.id, variant_id=variant_id, qty=qty))
    await db.flush()
    await db.refresh(cart, ["items"])
    return cart


async def set_item_qty(db: AsyncSession, cart: Cart, *, variant_id: uuid.UUID, qty: int) -> Cart:
    item = next((i for i in cart.items if i.variant_id == variant_id), None)
    if not item:
        if qty > 0:
            db.add(CartItem(cart_id=cart.id, variant_id=variant_id, qty=qty))
    else:
        if qty <= 0:
            await db.delete(item)
        else:
            item.qty = qty
    await db.flush()
    await db.refresh(cart, ["items"])
    return cart


async def remove_item(db: AsyncSession, cart: Cart, *, variant_id: uuid.UUID) -> Cart:
    item = next((i for i in cart.items if i.variant_id == variant_id), None)
    if item:
        await db.delete(item)
        await db.flush()
        await db.refresh(cart, ["items"])
    return cart


async def merge_anon_into_user(
    db: AsyncSession, *, user_id: uuid.UUID, anon_id: uuid.UUID
) -> Cart:
    """Move items from anon cart → user cart (sum qty on duplicates), delete anon cart."""
    user_cart = await get_or_create_cart(db, user_id=user_id)
    anon_cart = await db.scalar(select(Cart).where(Cart.anon_id == anon_id).options(selectinload(Cart.items)))
    if not anon_cart:
        return user_cart

    for item in anon_cart.items:
        existing = next((i for i in user_cart.items if i.variant_id == item.variant_id), None)
        if existing:
            existing.qty += item.qty
            await db.delete(item)
        else:
            item.cart_id = user_cart.id
    await db.flush()
    await db.delete(anon_cart)
    await db.flush()
    await db.refresh(user_cart, ["items"])
    return user_cart


async def cart_totals(db: AsyncSession, cart: Cart) -> dict:
    """Return cart contents + INR totals. Uses live variant prices/stock."""
    variant_ids = [i.variant_id for i in cart.items]
    if not variant_ids:
        return {"items": [], "subtotal_inr": 0, "shipping_inr": 0, "tax_inr": 0, "total_inr": 0}
    variants = {
        v.id: v
        for v in (
            await db.scalars(
                select(ProductVariant)
                .where(ProductVariant.id.in_(variant_ids))
                .options(selectinload(ProductVariant.product))
            )
        ).all()
    }
    items_out = []
    subtotal = 0
    for ci in cart.items:
        v = variants.get(ci.variant_id)
        if not v:
            continue
        line = float(v.price_inr) * ci.qty
        subtotal += line
        items_out.append({
            "variant_id": str(v.id),
            "product_sku": v.product.sku,
            "product_name": v.product.name,
            "image_url": v.product.image_url,
            "pack_size_g": v.pack_size_g,
            "unit_price_inr": float(v.price_inr),
            "qty": ci.qty,
            "line_total_inr": line,
            "in_stock": v.stock_qty >= ci.qty,
            "stock_qty": v.stock_qty,
        })
    shipping = 0 if subtotal >= 1000 else 80
    tax = round(subtotal * 0.05, 2)  # placeholder GST
    return {
        "items": items_out,
        "subtotal_inr": round(subtotal, 2),
        "shipping_inr": shipping,
        "tax_inr": tax,
        "total_inr": round(subtotal + shipping + tax, 2),
    }
