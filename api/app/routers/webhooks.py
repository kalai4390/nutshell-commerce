"""Stripe webhook receiver. Idempotent on event.id (tracked in orders.stripe_event_ids JSONB).
After marking the order paid, enqueues the tracking simulation worker job.
"""
import logging
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.services import payments as pay_svc

router = APIRouter(prefix="/webhooks", tags=["webhooks"])
log = logging.getLogger("webhooks")


@router.post("/stripe", status_code=status.HTTP_200_OK)
async def stripe_webhook(
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    stripe_signature: Annotated[str | None, Header()] = None,
):
    payload = await request.body()
    if not stripe_signature:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "missing Stripe-Signature header")
    try:
        event = pay_svc.verify_webhook(payload, stripe_signature)
    except ValueError as e:
        log.warning("invalid stripe webhook: %s", e)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "invalid signature") from e

    etype = event["type"]
    log.info("stripe event %s id=%s", etype, event["id"])

    if etype in ("payment_intent.succeeded",):
        pi = event["data"]["object"]
        order = await pay_svc.mark_order_paid(db, payment_intent_id=pi["id"], event_id=event["id"])
        await db.commit()
        if order:
            # Enqueue tracking sim
            try:
                from app.worker.queue import enqueue
                await enqueue("simulate_tracking", str(order.id))
            except Exception as e:
                log.warning("failed to enqueue simulate_tracking: %s", e)
    elif etype in ("payment_intent.payment_failed",):
        log.info("payment failed for %s", event["data"]["object"]["id"])
    else:
        log.debug("unhandled stripe event %s", etype)

    return {"received": True}
