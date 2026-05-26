"""Catalog seed: 10 cashew products × 3 pack sizes = 30 variants.
Pricing in INR per the research table.
Images: hotlinked from Unsplash/Pexels/Pixabay for dev; production should download these
to /seed/images and serve from web/public/.
"""
from decimal import Decimal

# Each entry: sku_root, name, grade, variant, description, image_url
SEED_PRODUCTS: list[dict] = [
    {
        "sku": "CSH-W180-RAW",
        "name": "W180 Whole Cashews — Raw",
        "grade": "W180",
        "variant": "raw",
        "description": "Our largest grade — the 'King of Cashews'. ~180 nuts per pound. Premium gifting choice.",
        "image_url": "https://images.unsplash.com/photo-1567892737950-30c4db37dd9d?w=1200&q=80",
        "prices": {250: 425, 500: 825, 1000: 1600},
        "stock": {250: 80, 500: 60, 1000: 40},
    },
    {
        "sku": "CSH-W240-RAW",
        "name": "W240 Whole Cashews — Raw",
        "grade": "W240",
        "variant": "raw",
        "description": "Large premium whole cashews — ideal for gifting and snacking.",
        "image_url": "https://images.unsplash.com/photo-1606923829579-0cb981a83e2e?w=1200&q=80",
        "prices": {250: 350, 500: 685, 1000: 1325},
        "stock": {250: 100, 500: 80, 1000: 50},
    },
    {
        "sku": "CSH-W320-RAW",
        "name": "W320 Whole Cashews — Raw",
        "grade": "W320",
        "variant": "raw",
        "description": "The most popular commercial grade. Versatile for cooking, sweets, or snacking.",
        "image_url": "https://images.unsplash.com/photo-1599596375999-90e93f86ba1d?w=1200&q=80",
        "prices": {250: 300, 500: 575, 1000: 1100},
        "stock": {250: 200, 500: 150, 1000: 100},
    },
    {
        "sku": "CSH-W400-RAW",
        "name": "W400 Whole Cashews — Raw",
        "grade": "W400",
        "variant": "raw",
        "description": "Smaller wholes — same quality, budget-friendly. Perfect for everyday cooking.",
        "image_url": "https://images.unsplash.com/photo-1568569350062-ebfa3cb195df?w=1200&q=80",
        "prices": {250: 275, 500: 525, 1000: 1000},
        "stock": {250: 200, 500: 150, 1000: 100},
    },
    {
        "sku": "CSH-W320-RST",
        "name": "W320 Roasted Cashews",
        "grade": "W320",
        "variant": "roasted",
        "description": "Slow-roasted W320 wholes. Light golden colour, deep nutty flavour. No oil added.",
        "image_url": "https://images.pexels.com/photos/1295572/pexels-photo-1295572.jpeg?auto=compress&w=1200",
        "prices": {250: 320, 500: 615, 1000: 1180},
        "stock": {250: 120, 500: 90, 1000: 60},
    },
    {
        "sku": "CSH-W320-SLT",
        "name": "W320 Salted Roasted Cashews",
        "grade": "W320",
        "variant": "salted",
        "description": "Roasted W320 with a light pinch of sea salt. The classic snacking cashew.",
        "image_url": "https://images.unsplash.com/photo-1606923829579-0cb981a83e2e?w=1200&q=80",
        "prices": {250: 325, 500: 625, 1000: 1200},
        "stock": {250: 150, 500: 120, 1000: 70},
    },
    {
        "sku": "CSH-W240-HNY",
        "name": "W240 Honey-Glazed Cashews",
        "grade": "W240",
        "variant": "honey",
        "description": "W240 wholes glazed with wildflower honey. Sweet, crunchy, perfect with coffee.",
        "image_url": "https://images.unsplash.com/photo-1567892737950-30c4db37dd9d?w=1200&q=80",
        "prices": {250: 385, 500: 740, 1000: 1425},
        "stock": {250: 80, 500: 60, 1000: 30},
    },
    {
        "sku": "CSH-W320-MSL",
        "name": "W320 Masala Cashews",
        "grade": "W320",
        "variant": "masala",
        "description": "Bold roasted masala spice blend — chilli, pepper, garlic, curry leaves.",
        "image_url": "https://images.pexels.com/photos/1295572/pexels-photo-1295572.jpeg?auto=compress&w=1200",
        "prices": {250: 330, 500: 635, 1000: 1225},
        "stock": {250: 100, 500: 80, 1000: 40},
    },
    {
        "sku": "CSH-LWP-RAW",
        "name": "Large White Pieces (LWP) — Raw",
        "grade": "LWP",
        "variant": "raw",
        "description": "Large white split pieces — same nut, broken during processing. Great for cooking and baking at a friendly price.",
        "image_url": "https://images.unsplash.com/photo-1599596375999-90e93f86ba1d?w=1200&q=80",
        "prices": {250: 230, 500: 440, 1000: 850},
        "stock": {250: 250, 500: 200, 1000: 120},
    },
    {
        "sku": "CSH-SWP-RAW",
        "name": "Small White Pieces (SWP) — Raw",
        "grade": "SWP",
        "variant": "raw",
        "description": "Smaller cashew pieces — ideal for sweets, milkshakes, garnishes, and budget cooking.",
        "image_url": "https://images.unsplash.com/photo-1568569350062-ebfa3cb195df?w=1200&q=80",
        "prices": {250: 200, 500: 380, 1000: 725},
        "stock": {250: 250, 500: 200, 1000: 120},
    },
]


FAQ_SEED: list[dict] = [
    {"id": "faq-grades", "q": "What do grades like W180, W240, W320 mean?",
     "a": "The number is the count of whole cashew kernels per pound (lb). W180 means roughly 180 nuts per pound — the largest grade. Lower numbers = bigger nuts = premium price. W320 is the most common everyday grade."},
    {"id": "faq-pieces", "q": "What are LWP and SWP?",
     "a": "LWP = Large White Pieces and SWP = Small White Pieces. These are cashew kernels that broke during processing. The taste and nutrition are identical to whole nuts; they're just cheaper. Perfect for cooking, baking, and sweets."},
    {"id": "faq-shipping", "q": "How long does shipping take?",
     "a": "We ship within 1 business day of order confirmation. Standard delivery across India takes 3-7 days depending on your pincode. You'll get a tracking link on your order page."},
    {"id": "faq-returns", "q": "What is your return policy?",
     "a": "Sealed, unopened packs can be returned within 7 days of delivery for a full refund. Opened packs cannot be returned for food-safety reasons. Damaged items in transit are replaced free of charge — please share a photo within 48 hours."},
    {"id": "faq-storage", "q": "How should I store cashews?",
     "a": "Keep them in an airtight container in a cool, dry place — they'll stay fresh for 3-4 months. For longer storage, refrigerate or freeze (up to a year). Avoid heat and humidity."},
    {"id": "faq-payment", "q": "Which payment methods do you accept?",
     "a": "We accept all major credit and debit cards, UPI, and net banking via Stripe. Cash on delivery is not currently supported."},
    {"id": "faq-guest", "q": "Do I need an account to order?",
     "a": "No — you can browse, add to cart, and check out as a guest. We only need an email and shipping address. After checkout you can set a password to save your order history."},
]


async def seed_catalog() -> None:
    """Idempotent: only inserts products/variants that don't already exist by SKU."""
    import logging
    from sqlalchemy import select
    from app.core.db import SessionLocal
    from app.models import Product, ProductVariant, InventoryMovement, InventoryReason

    log = logging.getLogger("seed.catalog")

    async with SessionLocal() as db:
        for entry in SEED_PRODUCTS:
            existing = await db.scalar(select(Product).where(Product.sku == entry["sku"]))
            if existing:
                continue
            product = Product(
                sku=entry["sku"],
                name=entry["name"],
                grade=entry["grade"],
                variant=entry["variant"],
                description=entry["description"],
                image_url=entry["image_url"],
                active=True,
            )
            db.add(product)
            await db.flush()
            for pack_g, price in entry["prices"].items():
                stock = entry["stock"][pack_g]
                v = ProductVariant(
                    product_id=product.id,
                    pack_size_g=pack_g,
                    price_inr=Decimal(str(price)),
                    stock_qty=stock,
                    reorder_level=20,
                )
                db.add(v)
                await db.flush()
                db.add(InventoryMovement(
                    variant_id=v.id, delta=stock, reason=InventoryReason.restock,
                    note="seed",
                ))
            log.info("seeded product %s", product.sku)
        await db.commit()
