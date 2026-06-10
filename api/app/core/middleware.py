"""Cross-cutting HTTP middleware: security headers + request body size cap.

These are defense-in-depth on top of whatever the edge proxy (Caddy/Nginx) adds.
Kept dependency-free and fail-safe so they never break a request path.
"""
from __future__ import annotations

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.config import settings

# Static headers applied to every response. HSTS is only meaningful over HTTPS;
# harmless on plain HTTP during local dev.
_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-site",
    # API serves JSON/SSE only — lock scripting down hard.
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
}


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach hardened security headers and strip server fingerprinting."""

    async def dispatch(self, request: Request, call_next):
        response: Response = await call_next(request)
        for key, value in _SECURITY_HEADERS.items():
            response.headers.setdefault(key, value)
        if settings.is_production:
            response.headers.setdefault(
                "Strict-Transport-Security",
                "max-age=63072000; includeSubDomains; preload",
            )
        # Don't advertise the server software.
        response.headers["Server"] = "cashew"
        return response


class BodySizeLimitMiddleware(BaseHTTPMiddleware):
    """Reject oversized request bodies early (declared Content-Length only)."""

    async def dispatch(self, request: Request, call_next):
        cl = request.headers.get("content-length")
        if cl is not None:
            try:
                if int(cl) > settings.MAX_BODY_BYTES:
                    return JSONResponse(
                        {"error": "payload_too_large", "max_bytes": settings.MAX_BODY_BYTES},
                        status_code=413,
                    )
            except ValueError:
                return JSONResponse({"error": "invalid_content_length"}, status_code=400)
        return await call_next(request)
