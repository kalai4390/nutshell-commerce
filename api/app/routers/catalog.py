from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.db import get_db
from app.models import Product, ProductVariant

router = APIRouter(prefix="/catalog", tags=["catalog"])


class VariantOut(BaseModel):
    id: str
    pack_size_g: int
    price_inr: Decimal
    stock_qty: int
    in_stock: bool


class ProductOut(BaseModel):
    id: str
    sku: str
    name: str
    grade: str
    variant: str
    description: str
    image_url: str
    variants: list[VariantOut]


def _serialize(p: Product) -> ProductOut:
    return ProductOut(
        id=str(p.id), sku=p.sku, name=p.name, grade=p.grade, variant=p.variant,
        description=p.description, image_url=p.image_url,
        variants=sorted(
            [
                VariantOut(
                    id=str(v.id), pack_size_g=v.pack_size_g, price_inr=v.price_inr,
                    stock_qty=v.stock_qty, in_stock=v.stock_qty > 0,
                )
                for v in p.variants
            ],
            key=lambda x: x.pack_size_g,
        ),
    )


@router.get("/products", response_model=list[ProductOut])
async def list_products(db: Annotated[AsyncSession, Depends(get_db)]):
    rows = (
        await db.scalars(
            select(Product).where(Product.active.is_(True)).options(selectinload(Product.variants)).order_by(Product.name)
        )
    ).all()
    return [_serialize(p) for p in rows]


@router.get("/products/{sku}", response_model=ProductOut)
async def get_product(sku: str, db: Annotated[AsyncSession, Depends(get_db)]):
    p = await db.scalar(
        select(Product).where(Product.sku == sku, Product.active.is_(True)).options(selectinload(Product.variants))
    )
    if not p:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "product not found")
    return _serialize(p)
