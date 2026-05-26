import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.security import (
    decode_token,
    hash_password,
    make_access_token,
    make_refresh_token,
    verify_password,
)
from app.models import RefreshToken, Role, User

router = APIRouter(prefix="/auth", tags=["auth"])


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str | None = None
    phone: str | None = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class RefreshIn(BaseModel):
    refresh_token: str


class TokenOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: str
    email: EmailStr
    name: str | None
    phone: str | None
    role: Role

    @classmethod
    def from_model(cls, u: User) -> "UserOut":
        return cls(id=str(u.id), email=u.email, name=u.name, phone=u.phone, role=u.role)


async def _issue_tokens(user: User, db: AsyncSession) -> TokenOut:
    """Mint access + refresh, persisting the refresh jti so it can be revoked."""
    refresh_token, jti, expires_at = make_refresh_token(sub=str(user.id))
    db.add(RefreshToken(jti=jti, user_id=user.id, expires_at=expires_at))
    await db.commit()
    return TokenOut(
        access_token=make_access_token(sub=str(user.id), role=user.role.value),
        refresh_token=refresh_token,
    )


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterIn, db: Annotated[AsyncSession, Depends(get_db)]):
    existing = await db.scalar(select(User).where(User.email == payload.email))
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "email already registered")
    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        name=payload.name,
        phone=payload.phone,
        role=Role.customer,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return await _issue_tokens(user, db)


@router.post("/login", response_model=TokenOut)
async def login(payload: LoginIn, db: Annotated[AsyncSession, Depends(get_db)]):
    user = await db.scalar(select(User).where(User.email == payload.email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid credentials")
    return await _issue_tokens(user, db)


@router.post("/refresh", response_model=TokenOut)
async def refresh(payload: RefreshIn, db: Annotated[AsyncSession, Depends(get_db)]):
    try:
        decoded = decode_token(payload.refresh_token)
    except ValueError as e:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(e)) from e
    if decoded.get("type") != "refresh":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "wrong token type")

    jti_raw = decoded.get("jti")
    if not jti_raw:
        # Legacy refresh tokens minted before rotation was added — reject so the
        # client is forced to re-authenticate against the hardened flow.
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "token missing jti")

    try:
        jti = uuid.UUID(jti_raw)
        user_id = uuid.UUID(decoded["sub"])
    except (ValueError, KeyError) as e:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "malformed token") from e

    record = await db.get(RefreshToken, jti)
    if record is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "unknown refresh token")
    if record.revoked_at is not None:
        # Reuse of a revoked token. Treat as compromise: kill all sessions for this user.
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == record.user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=datetime.now(tz=timezone.utc))
        )
        await db.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "refresh token reuse detected")
    if record.expires_at <= datetime.now(tz=timezone.utc):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "refresh token expired")
    if record.user_id != user_id:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "token user mismatch")

    user = await db.scalar(select(User).where(User.id == user_id))
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "user not found")

    record.revoked_at = datetime.now(tz=timezone.utc)
    await db.flush()
    return await _issue_tokens(user, db)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(payload: RefreshIn, db: Annotated[AsyncSession, Depends(get_db)]):
    """Revoke the presented refresh token. Idempotent — always returns 204."""
    try:
        decoded = decode_token(payload.refresh_token)
        jti = uuid.UUID(decoded.get("jti", ""))
    except (ValueError, KeyError):
        return None
    record = await db.get(RefreshToken, jti)
    if record and record.revoked_at is None:
        record.revoked_at = datetime.now(tz=timezone.utc)
        await db.commit()
    return None


@router.get("/me", response_model=UserOut)
async def me(user: Annotated[User, Depends(get_current_user)]):
    return UserOut.from_model(user)
