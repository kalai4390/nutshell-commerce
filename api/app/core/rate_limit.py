"""Lightweight Redis token-bucket rate limit middleware.

Per-IP, per-route-prefix. Fail-open if Redis is unavailable (logged).
Hard limits aimed at abusive bursts, not normal use.
"""
from __future__ import annotations

import logging
import time
from typing import Iterable

from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

import redis.asyncio as redis_async

from app.core.config import settings

log = logging.getLogger("uvicorn")

# (prefix, max_requests, window_seconds)
DEFAULT_RULES: tuple[tuple[str, int, int], ...] = (
    ("/auth/login", 10, 60),
    ("/auth/register", 5, 300),
    ("/auth/refresh", 60, 60),
    ("/chat/stream", 20, 60),
    ("/webhooks/stripe", 120, 60),
)


def _client_ip(request: Request) -> str:
    """Resolve the caller's IP.

    Behind a trusted reverse proxy we honor the left-most X-Forwarded-For entry
    (the original client). When proxy headers are NOT trusted we use the direct
    socket peer, so a client cannot spoof X-Forwarded-For to dodge limits.
    """
    if settings.TRUST_PROXY_HEADERS:
        xff = request.headers.get("x-forwarded-for")
        if xff:
            first = xff.split(",")[0].strip()
            if first:
                return first
    return request.client.host if request.client else "unknown"


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, rules: Iterable[tuple[str, int, int]] = DEFAULT_RULES):
        super().__init__(app)
        self.rules = tuple(rules)
        self._redis: redis_async.Redis | None = None

    async def _client(self) -> redis_async.Redis | None:
        if self._redis is None:
            try:
                self._redis = redis_async.from_url(settings.REDIS_URL, decode_responses=True)
            except Exception as e:  # pragma: no cover
                log.warning("rate-limit: redis init failed: %s", e)
                return None
        return self._redis

    def _match(self, path: str) -> tuple[int, int] | None:
        for prefix, limit, window in self.rules:
            if path.startswith(prefix):
                return limit, window
        return None

    async def dispatch(self, request: Request, call_next):
        rule = self._match(request.url.path)
        if not rule:
            return await call_next(request)
        limit, window = rule
        client = await self._client()
        if client is None:
            return await call_next(request)
        ip = _client_ip(request)
        bucket = int(time.time()) // window
        key = f"rl:{request.url.path}:{ip}:{bucket}"
        try:
            count = await client.incr(key)
            if count == 1:
                await client.expire(key, window + 1)
            if count > limit:
                return JSONResponse(
                    {"error": "rate_limited", "retry_after_s": window},
                    status_code=429,
                    headers={"Retry-After": str(window)},
                )
        except Exception as e:  # pragma: no cover
            log.warning("rate-limit: redis op failed (fail-open): %s", e)
        return await call_next(request)
