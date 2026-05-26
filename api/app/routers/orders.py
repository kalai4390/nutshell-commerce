"""Customer order endpoints. Supports both authenticated lookup (by session)
and guest lookup (by order_token URL)."""
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.db import get_db
from app.core.deps import get_current_user_optional
from app.models import Order, OrderStatus, Shipment, TrackingEvent, User

router = APIRouter(prefix="/orders", tags=["orders"])


class TrackingEventOut(BaseModel):
    status: str
    note: str
    occurred_at: datetime


class ShipmentOut(BaseModel):
    awb: str
    current_status: str
    eta: datetime | None
    events: list[TrackingEventOut]


class OrderItemOut(BaseModel):
    sku: str
    name: str
    pack_size_g: int
    qty: int
    unit_price_inr: Decimal
    line_total_inr: Decimal


class OrderOut(BaseModel):
    id: str
    order_token: str
    status: str
    subtotal_inr: Decimal
    shipping_inr: Decimal
    tax_inr: Decimal
    total_inr: Decimal
    address: dict
    items: list[OrderItemOut]
    shipment: ShipmentOut | None
    created_at: datetime
    is_guest: bool
    guest_email: str | None


def _serialize(order: Order) -> OrderOut:
    return OrderOut(
        id=str(order.id),
        order_token=str(order.order_token),
        status=order.status.value,
        subtotal_inr=order.subtotal_inr,
        shipping_inr=order.shipping_inr,
        tax_inr=order.tax_inr,
        total_inr=order.total_inr,
        address=order.address_snapshot or {},
        items=[
            OrderItemOut(
                sku=i.sku_snapshot, name=i.name_snapshot, pack_size_g=i.pack_size_g,
                qty=i.qty, unit_price_inr=i.unit_price_inr,
                line_total_inr=i.unit_price_inr * i.qty,
            ) for i in order.items
        ],
        shipment=(
            ShipmentOut(
                awb=order.shipment.awb,
                current_status=order.shipment.current_status.value,
                eta=order.shipment.eta,
                events=[
                    TrackingEventOut(status=e.status.value, note=e.note, occurred_at=e.occurred_at)
                    for e in order.shipment.events
                ],
            ) if order.shipment else None
        ),
        created_at=order.created_at,
        is_guest=order.user_id is None,
        guest_email=order.guest_email,
    )


async def _load(db: AsyncSession, where) -> Order | None:
    return await db.scalar(
        select(Order).where(where).options(
            selectinload(Order.items),
            selectinload(Order.shipment).selectinload(Shipment.events),
        )
    )


@router.get("", response_model=list[OrderOut])
async def list_my_orders(
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User | None, Depends(get_current_user_optional)],
):
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "login required")
    # Include both registered orders and guest orders that match the user's email
    rows = (
        await db.scalars(
            select(Order)
            .where((Order.user_id == user.id) | (Order.guest_email == user.email))
            .options(selectinload(Order.items), selectinload(Order.shipment).selectinload(Shipment.events))
            .order_by(Order.created_at.desc())
        )
    ).all()
    return [_serialize(o) for o in rows]


@router.get("/{order_id}", response_model=OrderOut)
async def get_my_order(
    order_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User | None, Depends(get_current_user_optional)],
):
    try:
        oid = uuid.UUID(order_id)
    except ValueError as e:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "order not found") from e
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "login required")
    order = await _load(db, Order.id == oid)
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "order not found")
    if order.user_id != user.id and order.guest_email != user.email:
        # Don't leak existence to other users
        raise HTTPException(status.HTTP_404_NOT_FOUND, "order not found")
    return _serialize(order)


@router.get("/guest/{order_token}", response_model=OrderOut)
async def get_guest_order(
    order_token: str,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    try:
        tok = uuid.UUID(order_token)
    except ValueError as e:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "order not found") from e
    order = await _load(db, Order.order_token == tok)
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "order not found")
    return _serialize(order)


class ClaimIn(BaseModel):
    password: str


@router.post("/guest/{order_token}/claim", status_code=status.HTTP_201_CREATED)
async def claim_guest_order(
    order_token: str,
    payload: ClaimIn,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """One-click account claim: turn a guest's email into a real user account and link past orders."""
    from app.core.security import hash_password, make_access_token, make_refresh_token
    from app.models import RefreshToken, Role
    try:
        tok = uuid.UUID(order_token)
    except ValueError as e:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "order not found") from e
    order = await db.scalar(select(Order).where(Order.order_token == tok))
    if not order or not order.guest_email:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "order not found")
    existing = await db.scalar(select(User).where(User.email == order.guest_email))
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "an account with this email already exists — please log in")
    user = User(
        email=order.guest_email,
        password_hash=hash_password(payload.password),
        role=Role.customer,
        name=(order.address_snapshot or {}).get("full_name") or order.guest_email.split("@")[0],
        phone=order.guest_phone,
    )
    db.add(user)
    await db.flush()
    # Link any prior guest orders by email
    prior = (await db.scalars(select(Order).where(Order.guest_email == user.email))).all()
    for o in prior:
        o.user_id = user.id
    refresh_token, jti, expires_at = make_refresh_token(str(user.id))
    db.add(RefreshToken(jti=jti, user_id=user.id, expires_at=expires_at))
    await db.commit()
    return {
        "access_token": make_access_token(str(user.id), user.role.value),
        "refresh_token": refresh_token,
        "user": {"id": str(user.id), "email": user.email, "role": user.role.value, "name": user.name},
    }
