"""Llama Guard 3 wrappers. Classifies text as safe/unsafe and returns a category if unsafe."""
import logging
import re

from app.chat.ollama_client import get_ollama
from app.core.config import settings

log = logging.getLogger("guard")


async def _classify(role: str, content: str) -> tuple[bool, str | None]:
    client = get_ollama()
    # Llama Guard expects a conversation; we wrap a single message with the role we want classified.
    res = await client.chat(
        messages=[{"role": role, "content": content}],
        model=settings.OLLAMA_GUARD_MODEL,
        stream=False,
    )
    out = (res.get("message", {}).get("content") or "").strip().lower()
    # Llama Guard outputs "safe" or "unsafe\n<category>"
    if out.startswith("safe"):
        return True, None
    if out.startswith("unsafe"):
        lines = [l.strip() for l in out.splitlines() if l.strip()]
        cat = lines[1] if len(lines) > 1 else "unsafe"
        return False, cat
    # On unknown output, fail open in dev but log loudly.
    log.warning("guard returned unrecognized output: %r", out[:120])
    return True, None


async def check_user_input(text: str) -> tuple[bool, str | None]:
    return await _classify("user", text)


async def check_assistant_output(text: str) -> tuple[bool, str | None]:
    return await _classify("assistant", text)


# Deterministic post-filter: strip card-like digit runs and bare emails not belonging to the user.
_CARD_RE = re.compile(r"\b(?:\d[ -]*?){13,19}\b")
_EMAIL_RE = re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b")


def strip_sensitive(text: str, *, allowed_emails: set[str] | None = None) -> str:
    text = _CARD_RE.sub("[redacted-card-like]", text)
    if allowed_emails is not None:
        def _sub(m):
            return m.group(0) if m.group(0).lower() in allowed_emails else "[redacted-email]"
        text = _EMAIL_RE.sub(_sub, text)
    return text
