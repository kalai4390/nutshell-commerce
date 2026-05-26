"""Farmer-only endpoints: inventory CRUD, order list/advance, audit logs."""
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.db import get_db
from app.core.deps import require_farmer
from app.models import (
    AuditLog, InventoryMovement, InventoryReason, Order, OrderStatus,
    Product, ProductVariant, Shipment, TrackingEvent, User,
)
from app.services import tracking_sim

router = APIRouter(prefix="/farmer", tags=["farmer"], dependencies=[Depends(require_farmer)])


class InventoryRow(BaseModel):
    variant_id: str
    sku: str
    name: str
    grade: str
    variant: str
    pack_size_g: int
    price_inr: Decimal
    stock_qty: int
    reorder_level: int
    low: bool


@router.get("/inventory", response_model=list[InventoryRow])
async def inventory(db: Annotated[AsyncSession, Depends(get_db)]):
    rows = (
        await db.scalars(
            select(ProductVariant).options(selectinload(ProductVariant.product)).order_by(ProductVariant.pack_size_g)
        )
    ).all()
    return [
        InventoryRow(
            variant_id=str(v.id), sku=v.product.sku, name=v.product.name,
            grade=v.product.grade, variant=v.product.variant,
            pack_size_g=v.pack_size_g, price_inr=v.price_inr,
            stock_qty=v.stock_qty, reorder_level=v.reorder_level,
            low=v.stock_qty <= v.reorder_level,
        )
        for v in rows
    ]


class AdjustIn(BaseModel):
    delta: int
    reason: InventoryReason = InventoryReason.adjust
    note: str | None = None


@router.post("/inventory/{variant_id}/adjust")
async def adjust_inventory(
    variant_id: str,
    payload: AdjustIn,
    user: Annotated[User, Depends(require_farmer)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    try:
        vid = uuid.UUID(variant_id)
    except ValueError as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "invalid variant id") from e
    v = await db.scalar(select(ProductVariant).where(ProductVariant.id == vid))
    if not v:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "variant not found")
    v.stock_qty = max(0, v.stock_qty + payload.delta)
    db.add(InventoryMovement(variant_id=v.id, delta=payload.delta, reason=payload.reason, note=payload.note))
    db.add(AuditLog(user_id=user.id, action="inventory.adjust", payload={"variant_id": variant_id, "delta": payload.delta, "reason": payload.reason.value}))
    await db.commit()
    return {"variant_id": variant_id, "stock_qty": v.stock_qty}


class OrderRow(BaseModel):
    id: str
    status: str
    total_inr: Decimal
    customer: str
    created_at: datetime
    item_count: int
    current_shipment_status: str | None


@router.get("/orders", response_model=list[OrderRow])
async def list_orders(
    db: Annotated[AsyncSession, Depends(get_db)],
    status_filter: str | None = None,
):
    q = select(Order).options(selectinload(Order.items), selectinload(Order.shipment)).order_by(Order.created_at.desc())
    if status_filter:
        try:
            q = q.where(Order.status == OrderStatus(status_filter))
        except ValueError:
            pass
    rows = (await db.scalars(q)).all()
    return [
        OrderRow(
            id=str(o.id), status=o.status.value, total_inr=o.total_inr,
            customer=(o.guest_email or (o.address_snapshot or {}).get("full_name") or "(registered)"),
            created_at=o.created_at, item_count=len(o.items),
            current_shipment_status=(o.shipment.current_status.value if o.shipment else None),
        )
        for o in rows
    ]


@router.post("/orders/{order_id}/advance")
async def advance_order(
    order_id: str,
    user: Annotated[User, Depends(require_farmer)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    try:
        oid = uuid.UUID(order_id)
    except ValueError as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "invalid order id") from e
    shp = await tracking_sim.manual_advance(db, order_id=oid)
    if not shp:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "shipment not found")
    db.add(AuditLog(user_id=user.id, action="shipment.advance", payload={"order_id": order_id, "new_status": shp.current_status.value}))
    await db.commit()
    return {"order_id": order_id, "current_status": shp.current_status.value}


class ShipmentRow(BaseModel):
    order_id: str
    awb: str
    current_status: str
    attempts: int
    eta: datetime | None
    customer: str
    last_event_at: datetime | None


@router.get("/shipments", response_model=list[ShipmentRow])
async def list_shipments(db: Annotated[AsyncSession, Depends(get_db)]):
    rows = (
        await db.scalars(
            select(Shipment).options(selectinload(Shipment.order), selectinload(Shipment.events)).order_by(Shipment.updated_at.desc())
        )
    ).all()
    out = []
    for s in rows:
        last_at = s.events[-1].occurred_at if s.events else None
        out.append(ShipmentRow(
            order_id=str(s.order_id), awb=s.awb,
            current_status=s.current_status.value, attempts=s.attempts, eta=s.eta,
            customer=(s.order.guest_email if s.order else None) or "(registered)",
            last_event_at=last_at,
        ))
    return out


class LogRow(BaseModel):
    created_at: datetime
    action: str
    payload: dict
    user_id: str | None


@router.get("/logs", response_model=list[LogRow])
async def logs(db: Annotated[AsyncSession, Depends(get_db)], limit: int = 100):
    rows = (await db.scalars(select(AuditLog).order_by(desc(AuditLog.created_at)).limit(limit))).all()
    return [LogRow(created_at=r.created_at, action=r.action, payload=r.payload, user_id=str(r.user_id) if r.user_id else None) for r in rows]


class StatsOut(BaseModel):
    orders_today: int
    revenue_today_inr: float
    pending_shipments: int
    low_stock_count: int


@router.post("/embed/rebuild")
async def rebuild_embeddings(
    user: Annotated[User, Depends(require_farmer)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Trigger catalog re-embedding. Enqueued so it doesn't block the request."""
    try:
        from app.worker.queue import enqueue
        await enqueue("embed_catalog")
        return {"enqueued": True}
    except Exception as e:
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, f"enqueue failed: {e}")


@router.get("/embed/rebuild")
async def rebuild_embeddings_get(user: Annotated[User, Depends(require_farmer)]):
    return {"hint": "POST to this endpoint to enqueue a re-embedding job"}


@router.get("/stats", response_model=StatsOut)
async def stats(db: Annotated[AsyncSession, Depends(get_db)]):
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_orders = (await db.scalars(select(Order).where(Order.created_at >= today_start))).all()
    pending = await db.scalar(
        select(func.count(Shipment.id)).where(
            Shipment.current_status.notin_([OrderStatus.DELIVERED, OrderStatus.CANCELLED, OrderStatus.RTO_DELIVERED])
        )
    )
    low = await db.scalar(select(func.count(ProductVariant.id)).where(ProductVariant.stock_qty <= ProductVariant.reorder_level))
    return StatsOut(
        orders_today=len(today_orders),
        revenue_today_inr=float(sum((o.total_inr for o in today_orders), Decimal(0))),
        pending_shipments=int(pending or 0),
        low_stock_count=int(low or 0),
    )
