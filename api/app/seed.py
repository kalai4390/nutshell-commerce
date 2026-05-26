"""Idempotent bootstrap: ensures the farmer account exists. Safe to run repeatedly.
Invoked from app startup, and exposed as `python -m app.seed` for manual runs.
"""
import asyncio
import logging

from sqlalchemy import select

from app.core.config import settings
from app.core.db import SessionLocal
from app.core.security import hash_password
from app.models import Role, User

log = logging.getLogger("seed")


async def ensure_farmer() -> None:
    async with SessionLocal() as db:
        existing = await db.scalar(select(User).where(User.email == settings.FARMER_EMAIL))
        if existing:
            if existing.role != Role.farmer:
                existing.role = Role.farmer
                await db.commit()
                log.info("upgraded %s to farmer role", existing.email)
            else:
                log.info("farmer account already present: %s", existing.email)
            return
        farmer = User(
            email=settings.FARMER_EMAIL,
            password_hash=hash_password(settings.FARMER_PASSWORD),
            name="Farm Owner",
            role=Role.farmer,
        )
        db.add(farmer)
        await db.commit()
        log.info("created farmer account: %s", settings.FARMER_EMAIL)


async def main() -> None:
    logging.basicConfig(level=logging.INFO)
    await ensure_farmer()
    from app.seed_catalog import seed_catalog
    await seed_catalog()


if __name__ == "__main__":
    asyncio.run(main())
