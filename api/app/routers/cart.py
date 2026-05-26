"""Cart router.

The Next.js proxy layer manages the `cashew_anon_cart` httpOnly cookie. It forwards the
anon cart id to this API via the `X-Anon-Cart-Id` header, alongside the bearer token if
the user is authenticated. This API doesn't set cookies itself — it stays cookie-free so
mobile / non-browser clients work too.
"""
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import get_current_user_optional
from app.models import User
from app.services import cart as cart_svc

router = APIRouter(prefix="/cart", tags=["cart"])


class AddItemIn(BaseModel):
    variant_id: uuid.UUID
    qty: int = 1


class SetQtyIn(BaseModel):
    variant_id: uuid.UUID
    qty: int


def _parse_anon(header: str | None) -> uuid.UUID | None:
    if not header:
        return None
    try:
        return uuid.UUID(header)
    except ValueError:
        return None


async def _resolve_cart(
    db: AsyncSession,
    user: User | None,
    anon_id: uuid.UUID | None,
    *,
    create_anon_if_missing: bool = False,
):
    """Returns (cart, new_anon_id_or_none).
    If both user_id and a different anon_id are present, the caller should merge.
    """
    new_anon = None
    if user:
        cart = await cart_svc.get_or_create_cart(db, user_id=user.id)
        return cart, None

    if anon_id is None and create_anon_if_missing:
        anon_id = uuid.uuid4()
        new_anon = anon_id
    if anon_id is None:
        # Nothing to return
        return None, None
    cart = await cart_svc.get_or_create_cart(db, anon_id=anon_id)
    return cart, new_anon


@router.get("")
async def get_cart(
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User | None, Depends(get_current_user_optional)],
    x_anon_cart_id: Annotated[str | None, Header()] = None,
):
    anon_id = _parse_anon(x_anon_cart_id)
    cart, _ = await _resolve_cart(db, user, anon_id)
    if not cart:
        return {"items": [], "subtotal_inr": 0, "shipping_inr": 0, "tax_inr": 0, "total_inr": 0, "anon_id": None}
    totals = await cart_svc.cart_totals(db, cart)
    return {**totals, "anon_id": str(cart.anon_id) if cart.anon_id else None}


@router.post("/items", status_code=status.HTTP_201_CREATED)
async def add_to_cart(
    payload: AddItemIn,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User | None, Depends(get_current_user_optional)],
    x_anon_cart_id: Annotated[str | None, Header()] = None,
):
    anon_id = _parse_anon(x_anon_cart_id)
    cart, new_anon = await _resolve_cart(db, user, anon_id, create_anon_if_missing=True)
    if not cart:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "could not resolve cart")
    try:
        await cart_svc.add_item(db, cart, variant_id=payload.variant_id, qty=payload.qty)
    except ValueError as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(e)) from e
    await db.commit()
    totals = await cart_svc.cart_totals(db, cart)
    return {**totals, "anon_id": str(new_anon) if new_anon else (str(cart.anon_id) if cart.anon_id else None)}


@router.put("/items")
async def set_item_qty(
    payload: SetQtyIn,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User | None, Depends(get_current_user_optional)],
    x_anon_cart_id: Annotated[str | None, Header()] = None,
):
    anon_id = _parse_anon(x_anon_cart_id)
    cart, _ = await _resolve_cart(db, user, anon_id)
    if not cart:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "no cart")
    await cart_svc.set_item_qty(db, cart, variant_id=payload.variant_id, qty=payload.qty)
    await db.commit()
    totals = await cart_svc.cart_totals(db, cart)
    return {**totals, "anon_id": str(cart.anon_id) if cart.anon_id else None}


@router.delete("/items/{variant_id}")
async def remove_item(
    variant_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User | None, Depends(get_current_user_optional)],
    x_anon_cart_id: Annotated[str | None, Header()] = None,
):
    anon_id = _parse_anon(x_anon_cart_id)
    cart, _ = await _resolve_cart(db, user, anon_id)
    if not cart:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "no cart")
    await cart_svc.remove_item(db, cart, variant_id=variant_id)
    await db.commit()
    totals = await cart_svc.cart_totals(db, cart)
    return {**totals, "anon_id": str(cart.anon_id) if cart.anon_id else None}


@router.post("/merge")
async def merge_cart(
    db: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[User | None, Depends(get_current_user_optional)],
    x_anon_cart_id: Annotated[str | None, Header()] = None,
):
    """Merge anon cart into the authenticated user's cart. Idempotent."""
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "authentication required")
    anon_id = _parse_anon(x_anon_cart_id)
    if not anon_id:
        cart = await cart_svc.get_or_create_cart(db, user_id=user.id)
        await db.commit()
        totals = await cart_svc.cart_totals(db, cart)
        return {**totals, "anon_id": None, "merged": False}
    cart = await cart_svc.merge_anon_into_user(db, user_id=user.id, anon_id=anon_id)
    await db.commit()
    totals = await cart_svc.cart_totals(db, cart)
    return {**totals, "anon_id": None, "merged": True}
