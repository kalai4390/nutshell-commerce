"""Lightweight arq enqueue helper used from API routes."""
import logging

from arq import create_pool
from arq.connections import RedisSettings

from app.core.config import settings

log = logging.getLogger("worker.queue")

_pool = None


def _redis_settings() -> RedisSettings:
    return RedisSettings.from_dsn(settings.REDIS_URL)


async def get_pool():
    global _pool
    if _pool is None:
        _pool = await create_pool(_redis_settings())
    return _pool


async def enqueue(task_name: str, *args, **kwargs):
    pool = await get_pool()
    return await pool.enqueue_job(task_name, *args, **kwargs)
