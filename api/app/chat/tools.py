"""Tool registries per role. Schemas exposed to the LLM never accept `user_id`/`customer_id`/
`farmer_id`. The dispatcher injects `_principal=session.user_id` server-side; any matching args
arriving from the model are popped before execution as defense-in-depth.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import (
    InventoryMovement, Order, OrderItem, OrderStatus, Product, ProductVariant,
    Shipment, User,
)

# ---- Customer tools ---------------------------------------------------------

async def get_my_orders(db: AsyncSession, *, _principal: User, limit: int = 5) -> dict:
    rows = (
        await db.scalars(
            select(Order)
            .where((Order.user_id == _principal.id) | (Order.guest_email == _principal.email))
            .options(selectinload(Order.shipment))
            .order_by(desc(Order.created_at))
            .limit(min(limit, 20))
        )
    ).all()
    return {
        "orders": [
            {
                "order_id": str(o.id),
                "status": o.status.value,
                "total_inr": float(o.total_inr),
                "placed_at": o.created_at.isoformat(),
                "current_shipment_status": (o.shipment.current_status.value if o.shipment else None),
            }
            for o in rows
        ]
    }


async def get_order_status(db: AsyncSession, *, _principal: User, order_id: str) -> dict:
    try:
        oid = uuid.UUID(order_id)
    except ValueError:
        return {"error": "invalid order_id"}
    o = await db.scalar(
        select(Order).where(Order.id == oid).options(
            selectinload(Order.shipment).selectinload(Shipment.events),
            selectinload(Order.items),
        )
    )
    if not o or (o.user_id != _principal.id and o.guest_email != _principal.email):
        return {"error": "order not found"}
    return {
        "order_id": str(o.id),
        "status": o.status.value,
        "total_inr": float(o.total_inr),
        "shipment": (
            {
                "current_status": o.shipment.current_status.value,
                "awb": o.shipment.awb,
                "eta": o.shipment.eta.isoformat() if o.shipment.eta else None,
                "events": [
                    {"status": e.status.value, "note": e.note, "at": e.occurred_at.isoformat()}
                    for e in o.shipment.events
                ],
            }
            if o.shipment else None
        ),
        "items": [{"sku": i.sku_snapshot, "name": i.name_snapshot, "qty": i.qty} for i in o.items],
    }


async def search_products(db: AsyncSession, *, _principal: User | None = None, q: str = "") -> dict:
    """Public-ish search. Allowed for both roles and (in future) anonymous chats."""
    if not q:
        return {"results": []}
    pattern = f"%{q.lower()}%"
    rows = (
        await db.scalars(
            select(Product).where(
                Product.active.is_(True),
                func.lower(Product.name).like(pattern) | func.lower(Product.description).like(pattern) | func.lower(Product.sku).like(pattern),
            ).options(selectinload(Product.variants)).limit(10)
        )
    ).all()
    return {
        "results": [
            {
                "sku": p.sku, "name": p.name, "grade": p.grade, "variant": p.variant,
                "prices": [{"pack_size_g": v.pack_size_g, "price_inr": float(v.price_inr), "in_stock": v.stock_qty > 0} for v in p.variants],
            }
            for p in rows
        ]
    }


async def get_product(db: AsyncSession, *, _principal: User | None = None, sku: str) -> dict:
    p = await db.scalar(select(Product).where(Product.sku == sku).options(selectinload(Product.variants)))
    if not p:
        return {"error": "not found"}
    return {
        "sku": p.sku, "name": p.name, "description": p.description, "grade": p.grade, "variant": p.variant,
        "variants": [{"pack_size_g": v.pack_size_g, "price_inr": float(v.price_inr), "in_stock": v.stock_qty > 0} for v in p.variants],
    }


# ---- Farmer tools -----------------------------------------------------------

async def get_inventory_levels(db: AsyncSession, *, _principal: User, low_only: bool = False) -> dict:
    q = select(ProductVariant).options(selectinload(ProductVariant.product))
    rows = (await db.scalars(q)).all()
    out = []
    for v in rows:
        if low_only and v.stock_qty > v.reorder_level:
            continue
        out.append({
            "sku": v.product.sku, "name": v.product.name, "pack_size_g": v.pack_size_g,
            "stock_qty": v.stock_qty, "reorder_level": v.reorder_level,
            "low": v.stock_qty <= v.reorder_level,
        })
    return {"variants": out}


async def list_orders(db: AsyncSession, *, _principal: User, status: str | None = None, days: int = 7) -> dict:
    since = datetime.now(tz=timezone.utc) - timedelta(days=max(1, min(days, 90)))
    q = select(Order).where(Order.created_at >= since).order_by(desc(Order.created_at)).limit(50)
    if status:
        try:
            q = q.where(Order.status == OrderStatus(status))
        except ValueError:
            return {"error": f"unknown status {status}"}
    rows = (await db.scalars(q)).all()
    return {"orders": [{"order_id": str(o.id), "status": o.status.value, "total_inr": float(o.total_inr), "placed_at": o.created_at.isoformat()} for o in rows]}


async def get_shipment(db: AsyncSession, *, _principal: User, order_id: str) -> dict:
    try:
        oid = uuid.UUID(order_id)
    except ValueError:
        return {"error": "invalid order_id"}
    s = await db.scalar(select(Shipment).where(Shipment.order_id == oid).options(selectinload(Shipment.events)))
    if not s:
        return {"error": "not found"}
    return {
        "awb": s.awb, "current_status": s.current_status.value,
        "attempts": s.attempts, "eta": s.eta.isoformat() if s.eta else None,
        "events": [{"status": e.status.value, "note": e.note, "at": e.occurred_at.isoformat()} for e in s.events],
    }


async def top_selling(db: AsyncSession, *, _principal: User, days: int = 30) -> dict:
    since = datetime.now(tz=timezone.utc) - timedelta(days=max(1, min(days, 365)))
    rows = (await db.execute(
        select(OrderItem.sku_snapshot, OrderItem.name_snapshot, func.sum(OrderItem.qty).label("qty"))
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.created_at >= since)
        .group_by(OrderItem.sku_snapshot, OrderItem.name_snapshot)
        .order_by(desc("qty"))
        .limit(10)
    )).all()
    return {"top": [{"sku": r[0], "name": r[1], "qty": int(r[2])} for r in rows]}


# ---- Schemas (exposed to the LLM) ------------------------------------------

CUSTOMER_TOOL_SCHEMAS: list[dict] = [
    {"type": "function", "function": {"name": "get_my_orders", "description": "List my recent orders.", "parameters": {"type": "object", "properties": {"limit": {"type": "integer"}}}}},
    {"type": "function", "function": {"name": "get_order_status", "description": "Get status of one of my own orders.", "parameters": {"type": "object", "properties": {"order_id": {"type": "string"}}, "required": ["order_id"]}}},
    {"type": "function", "function": {"name": "search_products", "description": "Search the cashew catalog.", "parameters": {"type": "object", "properties": {"q": {"type": "string"}}, "required": ["q"]}}},
    {"type": "function", "function": {"name": "get_product", "description": "Fetch a product by SKU.", "parameters": {"type": "object", "properties": {"sku": {"type": "string"}}, "required": ["sku"]}}},
]

FARMER_TOOL_SCHEMAS: list[dict] = [
    {"type": "function", "function": {"name": "get_inventory_levels", "description": "Current stock per variant.", "parameters": {"type": "object", "properties": {"low_only": {"type": "boolean"}}}}},
    {"type": "function", "function": {"name": "list_orders", "description": "List recent orders, optionally filtered.", "parameters": {"type": "object", "properties": {"status": {"type": "string"}, "days": {"type": "integer"}}}}},
    {"type": "function", "function": {"name": "get_shipment", "description": "Get shipment + tracking events for an order id.", "parameters": {"type": "object", "properties": {"order_id": {"type": "string"}}, "required": ["order_id"]}}},
    {"type": "function", "function": {"name": "top_selling", "description": "Top-selling SKUs over the last N days.", "parameters": {"type": "object", "properties": {"days": {"type": "integer"}}}}},
]


CUSTOMER_TOOL_IMPLS: dict[str, Any] = {
    "get_my_orders": get_my_orders,
    "get_order_status": get_order_status,
    "search_products": search_products,
    "get_product": get_product,
}

FARMER_TOOL_IMPLS: dict[str, Any] = {
    "get_inventory_levels": get_inventory_levels,
    "list_orders": list_orders,
    "get_shipment": get_shipment,
    "top_selling": top_selling,
}

# Guests get only public catalog tools — no order/inventory access.
GUEST_TOOL_SCHEMAS: list[dict] = [
    {"type": "function", "function": {"name": "search_products", "description": "Search the cashew catalog.", "parameters": {"type": "object", "properties": {"q": {"type": "string"}}, "required": ["q"]}}},
    {"type": "function", "function": {"name": "get_product", "description": "Fetch a product by SKU.", "parameters": {"type": "object", "properties": {"sku": {"type": "string"}}, "required": ["sku"]}}},
]

GUEST_TOOL_IMPLS: dict[str, Any] = {
    "search_products": search_products,
    "get_product": get_product,
}


def schemas_for(role: str) -> list[dict]:
    if role == "farmer":
        return FARMER_TOOL_SCHEMAS
    if role == "guest":
        return GUEST_TOOL_SCHEMAS
    return CUSTOMER_TOOL_SCHEMAS


def impls_for(role: str) -> dict[str, Any]:
    if role == "farmer":
        return FARMER_TOOL_IMPLS
    if role == "guest":
        return GUEST_TOOL_IMPLS
    return CUSTOMER_TOOL_IMPLS
