"""Tool dispatcher with authorization binding. Strips any principal-related args
the LLM tried to supply, then injects `_principal` from the session before invocation.
Audited via AuditLog.
"""
import logging
import time
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.chat.tools import impls_for
from app.models import AuditLog, User

log = logging.getLogger("dispatcher")

_BANNED_ARG_KEYS = {"user_id", "customer_id", "farmer_id", "_principal", "principal", "session_user_id"}


async def dispatch(
    db: AsyncSession,
    *,
    role: str,
    principal: User | None,
    name: str,
    args: dict[str, Any],
    session_id: str | None = None,
) -> dict[str, Any]:
    impls = impls_for(role)
    if name not in impls:
        return {"error": f"unknown tool {name}"}

    # Strip principal-related keys defense-in-depth.
    safe_args = {k: v for k, v in (args or {}).items() if k not in _BANNED_ARG_KEYS}
    fn = impls[name]
    t0 = time.perf_counter()
    try:
        result = await fn(db, _principal=principal, **safe_args)
    except TypeError as e:
        return {"error": f"bad arguments to {name}: {e}"}
    except Exception as e:  # pragma: no cover
        log.exception("tool %s failed", name)
        return {"error": f"tool error: {e}"}
    ms = int((time.perf_counter() - t0) * 1000)

    if principal is not None:
        db.add(AuditLog(
            user_id=principal.id,
            action=f"chat.tool.{name}",
            payload={
                "role": role,
                "args": safe_args,
                "session_id": session_id,
                "ms": ms,
                "ok": "error" not in result,
            },
        ))
        await db.flush()
    return result
