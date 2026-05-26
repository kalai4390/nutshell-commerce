# Cashew Atelier

> A production-shaped, single-tenant DTC commerce app for a small cashew farm — modern Next.js storefront, FastAPI backend, and a local LLM assistant grounded in your catalog and FAQs.

Browse the catalog, chat with an AI sommelier (guest, customer, or farmer mode), add to cart, check out via Stripe test mode, watch a simulated shipment tracker, and let the farmer manage inventory + orders from a separate dashboard. Everything runs locally via `docker compose up`.

![status](https://img.shields.io/badge/status-functional-success) ![python](https://img.shields.io/badge/python-3.12-blue) ![node](https://img.shields.io/badge/node-20-green) ![license](https://img.shields.io/badge/license-MIT-lightgrey)

---

## Highlights

- **Modern storefront** — Next.js 15 App Router, React Server Components, Tailwind with a bespoke cashew palette, Manrope + Playfair typography.
- **Three-role experience** — guest (browse + chat), customer (cart, checkout, order history), farmer (inventory, orders, shipments, logs).
- **AI assistant** with role-gated tools — guests/customers get product search & lookup; farmers get inventory and order operations. Streaming SSE responses, hybrid RAG (pgvector + BM25 + RRF), and a guardrail pre-filter (Llama Guard 3).
- **Anonymous → authenticated cart merge** — anon cart cookie seamlessly upgrades on login/register.
- **Stripe-first payments** with a transparent mock fallback when keys are missing, so dev "just works".
- **Webhook idempotency** + signature verification on the Stripe webhook endpoint.
- **Per-IP token-bucket rate limiting** on auth, chat, and webhook routes via Redis.
- **Production safety guards** — the API refuses to boot in `ENV=production` with default JWT / farmer credentials / missing Stripe keys.
- **Async-first FastAPI** with SQLAlchemy 2.0, asyncpg, Alembic migrations.

---

## Tech stack

| Layer | Choice |
|---|---|
| Web | Next.js 15 (App Router, RSC), Tailwind CSS, TypeScript |
| API | FastAPI 0.115, SQLAlchemy 2.0 (async), asyncpg, Pydantic v2 |
| DB | Postgres 16 + `pgvector` |
| Cache / queue | Redis 7 + `arq` worker |
| LLM | Ollama: `llama3.2:3b` (chat + tools), `llama-guard3:1b` (safety), `nomic-embed-text` (embeddings) |
| Payments | Stripe (test mode) + Stripe CLI sidecar for webhooks |
| Auth | JWT (HS256) with httpOnly cookies, bcrypt-hashed passwords |
| Migrations | Alembic |
| Orchestration | Docker Compose |

---

## Quickstart

Requires **Docker Desktop** (or Docker Engine + Compose plugin) and ~6 GB free RAM for the LLM.

```bash
git clone <this-repo> cashew-atelier
cd cashew-atelier
cp .env.example .env
# Generate a real JWT secret (pick one):
#   python -c "import secrets; print(secrets.token_hex(32))"
#   openssl rand -hex 32
# Paste it into .env JWT_SECRET=...

docker compose up --build
# First boot: ollama-init pulls ~3 GB of models. Subsequent boots are instant.
```

Open:

| URL | What |
|---|---|
| <http://localhost:3000> | Storefront |
| <http://localhost:3000/login> | Login / register |
| <http://localhost:3000/farmer> | Farmer dashboard (login as the seeded farmer) |
| <http://localhost:8000/docs> | API docs (Swagger) |
| <http://localhost:8000/healthz> | Health probe |

Seeded farmer credentials (dev only):

```
email:    farmer@cashew.example
password: changeme123
```

### Smoke test

```powershell
pwsh scripts/smoke.ps1
```

Runs 10 checks end-to-end: catalog read → register → cart → checkout → mock payment → guest order lookup → order history → farmer login → farmer dashboard → role separation.

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[Next.js App<br/>RSC + Tailwind]
    end
    subgraph Edge["Next.js Server :3000"]
        MW[middleware.ts<br/>route gating]
        AR[API route handlers<br/>cookie proxy]
    end
    subgraph API["FastAPI :8000"]
        AUTH[/auth/]
        CAT[/catalog/]
        CART[/cart/]
        CO[/checkout/]
        WH[/webhooks/stripe/]
        FM[/farmer/]
        CH[/chat/stream SSE/]
        DEV[/dev/ <i>non-prod</i>/]
    end
    subgraph Infra
        PG[(Postgres 16<br/>+ pgvector)]
        RD[(Redis)]
        OL[Ollama<br/>llama3.2:3b<br/>llama-guard3:1b<br/>nomic-embed-text]
        WK[arq worker<br/>tracking sim]
        ST[Stripe CLI<br/>profile=stripe]
    end

    UI <--> MW
    MW --> AR
    AR -- Bearer JWT --> AUTH
    AR --> CAT & CART & CO & FM & CH & DEV
    CH -- tool calls + RAG --> OL
    CH --> PG
    AUTH --> PG
    CAT & CART & CO & FM --> PG
    AR -. anon cart cookie .-> CART
    WK --> PG
    WK <--> RD
    AUTH & CH & WH -. rate limit .-> RD
    ST -- forwarded events --> WH
    WH --> PG
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the deep dive (data model, auth flow, chat tool loop, RAG pipeline, guardrails, webhook idempotency).

### Repository layout

```
api/                FastAPI app
  app/
    chat/           tool registry, dispatcher, guardrails, RAG, ollama client
    core/           config, db, deps, rate_limit, security
    models/         SQLAlchemy models (user, product, commerce, embedding)
    routers/        HTTP routers (auth, catalog, cart, checkout, chat,
                    farmer, orders, webhooks, dev)
    services/       business logic (cart, payments, tracking_sim)
    worker/         arq queue + background tasks
  migrations/       Alembic
  tests/            pytest suite (auth binding, role separation,
                    webhook idempotency)
web/                Next.js 15 app
  app/              App Router pages + API route handlers
  components/       Shared React components (cart, chat, auth modal,
                    farmer tabs)
  lib/auth/         httpOnly-cookie auth proxy
  middleware.ts     Lightweight route gating
deploy/             Caddyfile example for prod reverse proxy
scripts/            Smoke tests, dev tooling
seed/               Reference imagery (not committed)
```

---

## Environment variables

All settings flow through a single root `.env` (git-ignored). See [`.env.example`](.env.example) for the canonical list.

| Key | Required | Notes |
|---|---|---|
| `ENV` | yes | `dev` or `production`. Prod enables strict startup checks. |
| `JWT_SECRET` | yes | Must be ≥32 chars in production. Generate with `openssl rand -hex 32`. |
| `POSTGRES_USER` / `_PASSWORD` / `_DB` | yes | Rotate before prod. |
| `FARMER_EMAIL` / `FARMER_PASSWORD` | yes | Seeded on first boot. Prod rejects default password. |
| `STRIPE_SECRET_KEY` | dev: optional | If blank, checkout falls back to a mock PaymentIntent. |
| `STRIPE_WEBHOOK_SECRET` | dev: optional | Required for real Stripe webhook delivery. |
| `CORS_ORIGINS` | yes | Comma-separated origins allowed to call the API. |
| `PUBLIC_API_URL` | yes | Used by the browser (HTTPS in prod). |

---

## Security posture

- **Secrets** — `.env` is git-ignored at every level (root + `api/` + `web/`). Only `.env.example` is committed.
- **Auth** — JWT HS256 with short-lived access tokens (15 min) + long-lived refresh tokens (30 d). Tokens are stored in **httpOnly, `SameSite=Lax`, Secure-in-prod** cookies. The browser never sees the raw JWT.
- **Passwords** — bcrypt via passlib (pinned `bcrypt==4.0.1`), 8–128 chars enforced server-side.
- **CORS** — explicit allowlist, credentials enabled.
- **Rate limiting** — Redis token bucket per-IP per-route-prefix: `auth/login` 10/min, `auth/register` 5/5 min, `chat/stream` 20/min, `webhooks/stripe` 120/min.
- **Webhooks** — Stripe signature verification required + event-id idempotency table.
- **Role separation** — `/farmer/*` API and UI routes enforce `role=farmer`; verified by automated test.
- **AI guardrails** — every chat turn is screened by Llama Guard 3 before model generation. Unsafe categories return a refusal SSE event.
- **Production safety** — startup refuses to boot when `ENV=production` with default `JWT_SECRET`, default `FARMER_PASSWORD`, or malformed Stripe keys.
- **Open redirect** — `/login?next=` only accepts same-origin paths.
- **Dev-only routes** — `/dev/*` endpoints (mock payment, etc.) are not registered when `ENV=production`.

Known follow-ups (not blocking v1): refresh-token rotation with revocation list, optional CSP header, multi-factor auth, password reset flow.

---

## Common commands

```bash
# Apply pending migrations
docker compose exec api alembic upgrade head

# Reseed catalog (idempotent)
docker compose exec api python -m app.seed_catalog

# Tail API logs
docker compose logs -f api

# Run pytest suite
docker compose exec api pytest

# Stop everything (keeps volumes)
docker compose down
```

---

## Production deploy (Ubuntu, condensed)

```bash
# 1. Install Docker
curl -fsSL https://get.docker.com | sh && sudo usermod -aG docker $USER

# 2. Clone + configure
git clone <repo> /opt/cashew && cd /opt/cashew
cp .env.example .env
# Edit .env: ENV=production, strong JWT_SECRET / POSTGRES_PASSWORD / FARMER_PASSWORD,
# real Stripe keys, PUBLIC_API_URL=https://yourdomain, CORS_ORIGINS=https://yourdomain

# 3. Production stack (no override.yml)
docker compose -f docker-compose.yml up -d --build
docker compose -f docker-compose.yml exec api alembic upgrade head

# 4. TLS reverse proxy
sudo apt install caddy
sudo cp deploy/Caddyfile.example /etc/caddy/Caddyfile  # edit domain
sudo systemctl reload caddy

# 5. Register Stripe webhook in dashboard → paste whsec_... into .env → restart api
```

Hardware floor: 4 vCPU / 16 GB RAM / 50 GB disk. `llama3.2:3b` runs comfortably on CPU; a GPU host with `nvidia-container-toolkit` is faster — uncomment the `deploy.resources` block under `ollama` in `docker-compose.yml`.

---

## License

MIT — see [LICENSE](LICENSE).
