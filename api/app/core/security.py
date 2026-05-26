import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(plain: str) -> str:
    return pwd.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd.verify(plain, hashed)


def _encode(payload: dict[str, Any], ttl: timedelta) -> str:
    now = datetime.now(tz=timezone.utc)
    to_encode = {**payload, "iat": now, "exp": now + ttl}
    return jwt.encode(to_encode, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def make_access_token(sub: str, role: str) -> str:
    return _encode({"sub": sub, "role": role, "type": "access"}, timedelta(minutes=settings.ACCESS_TTL_MIN))


def make_refresh_token(sub: str) -> tuple[str, uuid.UUID, datetime]:
    """Return ``(token, jti, expires_at)`` so the caller can record the jti server-side."""
    jti = uuid.uuid4()
    ttl = timedelta(days=settings.REFRESH_TTL_DAYS)
    expires_at = datetime.now(tz=timezone.utc) + ttl
    token = _encode({"sub": sub, "type": "refresh", "jti": str(jti)}, ttl)
    return token, jti, expires_at


def decode_token(token: str) -> dict[str, Any]:
    try:
        return jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
    except JWTError as e:
        raise ValueError(f"invalid token: {e}") from e
