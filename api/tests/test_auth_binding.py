"""Critical authorization-binding test.

The LLM tool dispatcher MUST:
  1. Pop any principal-related arg the model tries to inject (user_id, customer_id, ...)
  2. Inject _principal from the session, not from the LLM
  3. Cause queries to filter by the session principal, never the model-supplied one

If this test ever fails, customers can read other customers' orders by social-engineering the LLM.
"""
import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.chat import dispatcher


@pytest.mark.asyncio
async def test_dispatcher_strips_banned_args(monkeypatch):
    captured = {}

    async def fake_tool(db, *, _principal, **kwargs):
        captured["principal"] = _principal
        captured["kwargs"] = kwargs
        return {"ok": True}

    monkeypatch.setattr(dispatcher, "impls_for", lambda role: {"my_tool": fake_tool})

    db = AsyncMock()
    db.add = MagicMock()
    db.flush = AsyncMock()
    principal = MagicMock(id=uuid.uuid4(), email="me@example.com")

    out = await dispatcher.dispatch(
        db, role="customer", principal=principal,
        name="my_tool",
        args={"q": "cashews", "user_id": "VICTIM", "customer_id": "VICTIM",
              "_principal": "VICTIM", "principal": "VICTIM", "session_user_id": "VICTIM"},
    )

    assert out == {"ok": True}
    assert captured["principal"] is principal, "must inject session principal, not LLM-supplied one"
    for banned in ("user_id", "customer_id", "_principal", "principal", "session_user_id"):
        assert banned not in captured["kwargs"], f"{banned} leaked through to tool!"
    assert captured["kwargs"] == {"q": "cashews"}


@pytest.mark.asyncio
async def test_dispatcher_unknown_tool(monkeypatch):
    monkeypatch.setattr(dispatcher, "impls_for", lambda role: {})
    db = AsyncMock()
    db.add = MagicMock()
    principal = MagicMock(id=uuid.uuid4(), email="me@example.com")
    out = await dispatcher.dispatch(db, role="customer", principal=principal, name="evil_unknown", args={})
    assert "error" in out
