"""Dev-only helpers — auto-mark a mock PaymentIntent as paid so the UX works without Stripe.
Disabled in production via ENV check."""
import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.db import get_db
from app.services import payments as pay_svc

router = APIRouter(prefix="/dev", tags=["dev"])
log = logging.getLogger("dev")


class MarkPaidIn(BaseModel):
    payment_intent_id: str


@router.post("/simulate-paid")
async def simulate_paid(
    payload: MarkPaidIn,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    if settings.ENV == "production":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "disabled in production")
    if not payload.payment_intent_id.startswith("mock_pi_"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "only mock_pi_* allowed; use real Stripe webhook in non-mock mode")
    order = await pay_svc.mark_order_paid(
        db, payment_intent_id=payload.payment_intent_id, event_id=f"dev_{payload.payment_intent_id}"
    )
    await db.commit()
    if not order:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "order not found")
    try:
        from app.worker.queue import enqueue
        await enqueue("simulate_tracking", str(order.id))
    except Exception as e:
        log.warning("enqueue failed (worker not running?): %s", e)
    return {"order_id": str(order.id), "status": order.status.value}
