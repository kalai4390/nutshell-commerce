"""Arq worker tasks: tracking simulation + catalog embedding."""
import asyncio
import logging
import uuid

from arq.connections import RedisSettings
from sqlalchemy import select

from app.core.config import settings
from app.core.db import SessionLocal
from app.models import Order, OrderStatus, Shipment
from app.services import tracking_sim

log = logging.getLogger("worker")


async def simulate_tracking(ctx, order_id: str):
    """Walk a confirmed order's shipment through the standard delivery states."""
    oid = uuid.UUID(order_id)
    async with SessionLocal() as db:
        shp = await db.scalar(select(Shipment).where(Shipment.order_id == oid))
        if not shp:
            log.warning("no shipment for order %s", oid)
            return
        if shp.current_status in (OrderStatus.DELIVERED, OrderStatus.CANCELLED, OrderStatus.RTO_DELIVERED):
            return

    for status, delay, note in tracking_sim.STAGES:
        await asyncio.sleep(delay)
        async with SessionLocal() as db:
            shp = await db.scalar(select(Shipment).where(Shipment.order_id == oid))
            if not shp:
                return
            if shp.current_status in (OrderStatus.DELIVERED, OrderStatus.CANCELLED, OrderStatus.RTO_DELIVERED):
                log.info("shipment for order %s terminated externally — stopping sim", oid)
                return
            # Don't move backwards if a manual advance overtook us
            order_seq = [s for s, *_ in tracking_sim.STAGES]
            try:
                if order_seq.index(shp.current_status) >= order_seq.index(status):
                    continue
            except ValueError:
                pass
            await tracking_sim.advance(db, shipment_id=shp.id, status=status, note=note)
            await db.commit()
    log.info("simulate_tracking complete for order %s", oid)


async def embed_catalog(ctx):
    """Embed all products + FAQs into pgvector. Idempotent: overwrites by source_id."""
    from app.chat.rag import rebuild_embeddings
    async with SessionLocal() as db:
        await rebuild_embeddings(db)
        await db.commit()
    log.info("catalog embeddings rebuilt")


async def startup(ctx):
    log.info("arq worker starting")


async def shutdown(ctx):
    log.info("arq worker stopping")


class WorkerSettings:
    functions = [simulate_tracking, embed_catalog]
    on_startup = startup
    on_shutdown = shutdown
    redis_settings = RedisSettings.from_dsn(settings.REDIS_URL)
    keep_result = 60 * 60  # 1h
