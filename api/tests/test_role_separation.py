"""Role separation: customer A must NOT be able to read customer B's order via chat tools.

Even if the LLM is socially engineered into calling get_order_status with another user's
order_id, the tool must return {"error": "order not found"} — never leak existence and
never return data.
"""
import uuid
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.chat.tools import get_order_status
from app.models import OrderStatus


class FakeOrder:
    def __init__(self, owner_id, owner_email="victim@example.com"):
        self.id = uuid.uuid4()
        self.user_id = owner_id
        self.guest_email = owner_email
        self.status = OrderStatus.CONFIRMED
        self.total_inr = Decimal("999.00")
        self.shipment = None
        self.items = []


@pytest.mark.asyncio
async def test_customer_cannot_read_other_customers_order():
    victim_id = uuid.uuid4()
    attacker_id = uuid.uuid4()
    order = FakeOrder(owner_id=victim_id, owner_email="victim@example.com")

    db = MagicMock()
    db.scalar = AsyncMock(return_value=order)

    attacker = MagicMock(id=attacker_id, email="attacker@example.com")
    out = await get_order_status(db, _principal=attacker, order_id=str(order.id))

    assert out == {"error": "order not found"}, "must not leak any order data across users"


@pytest.mark.asyncio
async def test_customer_can_read_own_order():
    owner_id = uuid.uuid4()
    order = FakeOrder(owner_id=owner_id, owner_email="me@example.com")

    db = MagicMock()
    db.scalar = AsyncMock(return_value=order)

    owner = MagicMock(id=owner_id, email="me@example.com")
    out = await get_order_status(db, _principal=owner, order_id=str(order.id))

    assert "error" not in out
    assert out["order_id"] == str(order.id)
    assert out["status"] == OrderStatus.CONFIRMED.value


@pytest.mark.asyncio
async def test_invalid_uuid_rejected():
    db = MagicMock()
    db.scalar = AsyncMock(return_value=None)
    owner = MagicMock(id=uuid.uuid4(), email="me@example.com")
    out = await get_order_status(db, _principal=owner, order_id="not-a-uuid")
    assert out == {"error": "invalid order_id"}
