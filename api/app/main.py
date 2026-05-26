import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.rate_limit import RateLimitMiddleware
from app.routers import (
    auth as auth_router,
    cart as cart_router,
    catalog as catalog_router,
    chat as chat_router,
    checkout as checkout_router,
    dev as dev_router,
    farmer as farmer_router,
    orders as orders_router,
    webhooks as webhooks_router,
)
from app.seed import ensure_farmer

log = logging.getLogger("uvicorn")


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await ensure_farmer()
        from app.seed_catalog import seed_catalog
        await seed_catalog()
    except Exception as e:
        # Don't crash the API if the DB isn't migrated yet; surface for debugging.
        log.warning("startup seed skipped: %s", e)
    yield


app = FastAPI(title="Cashew API", version="0.1.0", lifespan=lifespan)

app.add_middleware(RateLimitMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Anon-Cart", "Stripe-Signature"],
    max_age=600,
)


@app.get("/healthz")
async def healthz():
    return {"status": "ok", "env": settings.ENV}


@app.get("/")
async def root():
    return {"service": "cashew-api", "version": "0.1.0"}


app.include_router(auth_router.router)
app.include_router(catalog_router.router)
app.include_router(cart_router.router)
app.include_router(checkout_router.router)
app.include_router(orders_router.router)
app.include_router(webhooks_router.router)
app.include_router(farmer_router.router)
app.include_router(chat_router.router)
if settings.ENV != "production":
    app.include_router(dev_router.router)
