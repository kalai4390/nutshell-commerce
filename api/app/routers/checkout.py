import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.db import get_db
from app.core.deps import get_current_user_optional
from app.models import Cart, User
from app.services import cart as cart_svc, payments as pay_svc

router = APIRouter(prefix="/checkout", tags=["checkout"])


class AddressIn(BaseModel):
    full_name: str
    phone: str
    line1: str
    line2: str | None = None
    city: str
    state: str
    pincode: str


class CheckoutIn(BaseModel):
    address: AddressIn
    # Required only for guest checkout
    guest_email: EmailStr | None = None


class CheckoutOut(BaseModel):
    order_id: str
    order_token: str
    total_inr: float
    payment_intent_client_secret: str | None
    stripe_payment_intent_id: str | None


def _parse_anon(header: str | None) -> uuid.UUID | None:
    if not header:
        return None
    try:
        return uuid.UUID(header)
    except ValueError:
        return None


@router.post("", response_model=CheckoutOut, status_code=status.HTTP_201_CREATED)
async def checkout(
    payload: CheckoutIn,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User | None, Depends(get_current_user_optional)],
    x_anon_cart_id: Annotated[str | None, Header()] = None,
):
    anon_id = _parse_anon(x_anon_cart_id)

    # Resolve the right cart. If both user and anon, prefer user but merge.
    if user and anon_id:
        cart = await cart_svc.merge_anon_into_user(db, user_id=user.id, anon_id=anon_id)
    elif user:
        cart = await cart_svc.get_or_create_cart(db, user_id=user.id)
    elif anon_id:
        cart = await cart_svc.get_or_create_cart(db, anon_id=anon_id)
    else:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "no cart found")

    if not cart.items:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "cart is empty")

    guest_email: str | None = None
    guest_phone: str | None = None
    if not user:
        if not payload.guest_email:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "guest_email required for guest checkout")
        guest_email = payload.guest_email
        guest_phone = payload.address.phone

    try:
        order = await pay_svc.create_order_from_cart(
            db,
            cart=cart,
            user_id=user.id if user else None,
            guest_email=guest_email,
            guest_phone=guest_phone,
            address=payload.address.model_dump(),
        )
    except ValueError as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(e)) from e

    # Empty the cart (keep the cart row to preserve user/anon binding for future shopping)
    await pay_svc.cancel_anon_or_user_cart_after_checkout(db, cart=cart)
    await db.commit()

    client_secret = await pay_svc.get_client_secret(order)
    return CheckoutOut(
        order_id=str(order.id),
        order_token=str(order.order_token),
        total_inr=float(order.total_inr),
        payment_intent_client_secret=client_secret,
        stripe_payment_intent_id=order.stripe_payment_intent_id,
    )
