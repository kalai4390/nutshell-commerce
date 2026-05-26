"""RAG: embed catalog + FAQs, then retrieve via pgvector cosine similarity
fused with Postgres tsvector BM25 using RRF (reciprocal rank fusion).
"""
import logging

from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.chat.ollama_client import get_ollama
from app.core.config import settings
from app.models import Embedding, Product
from app.seed_catalog import FAQ_SEED

log = logging.getLogger("rag")


def _product_chunks(p: Product) -> list[str]:
    base = f"{p.name} ({p.grade}, {p.variant}). SKU {p.sku}. {p.description}"
    pack_summary = ", ".join(f"{v.pack_size_g}g at ₹{v.price_inr}" for v in p.variants)
    return [base, f"{p.name}: available pack sizes — {pack_summary}."]


async def rebuild_embeddings(db: AsyncSession) -> int:
    """Re-embed all products + FAQs. Idempotent: deletes old rows by source_id first."""
    client = get_ollama()
    inserted = 0
    products = (await db.scalars(select(Product).options(selectinload(Product.variants)))).all()

    for p in products:
        await db.execute(delete(Embedding).where(Embedding.source_type == "product", Embedding.source_id == p.sku))
        for i, chunk in enumerate(_product_chunks(p)):
            vec = await client.embed(chunk)
            if len(vec) != settings.EMBED_DIM:
                log.warning("embedding dim mismatch: got %d, expected %d", len(vec), settings.EMBED_DIM)
                continue
            db.add(Embedding(source_type="product", source_id=p.sku, chunk=chunk, embedding=vec))
            inserted += 1

    for i, faq in enumerate(FAQ_SEED):
        sid = f"faq-{i}"
        await db.execute(delete(Embedding).where(Embedding.source_type == "faq", Embedding.source_id == sid))
        body = f"Q: {faq['q']}\nA: {faq['a']}"
        vec = await client.embed(body)
        db.add(Embedding(source_type="faq", source_id=sid, chunk=body, embedding=vec))
        inserted += 1

    log.info("rebuilt %d embedding rows", inserted)
    return inserted


async def retrieve(db: AsyncSession, query: str, *, k: int = None) -> list[dict]:
    """Hybrid retrieval: pgvector cosine + tsvector BM25 fused with RRF (k_rrf=60)."""
    k = k or settings.RAG_TOP_K
    client = get_ollama()
    qvec = await client.embed(query)

    # Vector results (cosine distance — smaller is better)
    vector_rows = (await db.execute(text(
        """
        SELECT id, source_type, source_id, chunk,
               (embedding <=> CAST(:q AS vector)) AS dist
        FROM embeddings
        ORDER BY embedding <=> CAST(:q AS vector)
        LIMIT :k
        """
    ), {"q": str(qvec), "k": k * 3})).mappings().all()

    # BM25 lexical fallback via ts_rank_cd
    bm_rows = (await db.execute(text(
        """
        SELECT id, source_type, source_id, chunk,
               ts_rank_cd(to_tsvector('english', chunk), plainto_tsquery('english', :q)) AS score
        FROM embeddings
        WHERE to_tsvector('english', chunk) @@ plainto_tsquery('english', :q)
        ORDER BY score DESC
        LIMIT :k
        """
    ), {"q": query, "k": k * 3})).mappings().all()

    # RRF fusion
    K_RRF = 60
    fused: dict[str, dict] = {}
    for rank, row in enumerate(vector_rows):
        key = str(row["id"])
        fused.setdefault(key, {"row": dict(row), "score": 0.0})
        fused[key]["score"] += 1.0 / (K_RRF + rank + 1)
    for rank, row in enumerate(bm_rows):
        key = str(row["id"])
        fused.setdefault(key, {"row": dict(row), "score": 0.0})
        fused[key]["score"] += 1.0 / (K_RRF + rank + 1)

    ranked = sorted(fused.values(), key=lambda x: x["score"], reverse=True)[:k]
    return [
        {"source_type": r["row"]["source_type"], "source_id": r["row"]["source_id"], "chunk": r["row"]["chunk"], "score": r["score"]}
        for r in ranked
    ]
