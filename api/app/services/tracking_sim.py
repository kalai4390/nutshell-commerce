"""Shipment state-machine simulator. Advances through:
CONFIRMED → PACKED → MANIFESTED → IN_TRANSIT → OUT_FOR_DELIVERY → DELIVERED
"""
import logging
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Order, OrderStatus, Shipment, TrackingEvent

log = logging.getLogger("tracking")

# Demo cadence: stage delay (seconds) and human-readable note.
STAGES: list[tuple[OrderStatus, int, str]] = [
    (OrderStatus.PACKED,          30, "Packed at the farm"),
    (OrderStatus.MANIFESTED,      60, "Handed over to courier partner"),
    (OrderStatus.IN_TRANSIT,      90, "In transit"),
    (OrderStatus.OUT_FOR_DELIVERY, 60, "Out for delivery"),
    (OrderStatus.DELIVERED,       60, "Delivered to recipient"),
]


async def advance(db: AsyncSession, *, shipment_id: uuid.UUID, status: OrderStatus, note: str) -> None:
    shp = await db.scalar(select(Shipment).where(Shipment.id == shipment_id))
    if not shp:
        return
    shp.current_status = status
    db.add(TrackingEvent(shipment_id=shp.id, status=status, note=note))
    order = await db.scalar(select(Order).where(Order.id == shp.order_id))
    if order:
        order.status = status
    if status == OrderStatus.PACKED:
        shp.eta = datetime.now(tz=timezone.utc) + timedelta(seconds=270)
    await db.flush()
    log.info("shipment %s → %s", shipment_id, status.value)


async def manual_advance(db: AsyncSession, *, order_id: uuid.UUID) -> Shipment | None:
    """Used by the farmer dashboard: bump to the next state if not terminal."""
    shp = await db.scalar(select(Shipment).where(Shipment.order_id == order_id))
    if not shp:
        return None
    sequence = [s for s, *_ in STAGES]
    if shp.current_status == OrderStatus.CONFIRMED:
        next_status = sequence[0]
    else:
        try:
            i = sequence.index(shp.current_status)
            if i + 1 >= len(sequence):
                return shp
            next_status = sequence[i + 1]
        except ValueError:
            return shp
    note = next(n for s, _, n in STAGES if s == next_status)
    await advance(db, shipment_id=shp.id, status=next_status, note=note)
    return shp
