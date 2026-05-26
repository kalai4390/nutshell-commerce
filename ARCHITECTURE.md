# Architecture

A deep dive into how Cashew Atelier fits together — the data model, request flows, and the AI assistant pipeline.

---

## 1. Services

```mermaid
flowchart TB
    subgraph Compose["docker compose (project: claudecashew)"]
        web[web<br/>Next.js 15<br/>:3000]
        api[api<br/>FastAPI<br/>:8000]
        worker[worker<br/>arq]
        db[(db<br/>postgres:pgvector)]
        redis[(redis)]
        ollama[ollama]
        init[ollama-init<br/>one-shot]
        stripe[stripe-cli<br/>profile=stripe]
    end
    init -- pulls models --> ollama
    web -- HTTP --> api
    api -- SQL --> db
    api -- token bucket --> redis
    api -- /api/chat --> ollama
    worker -- jobs --> redis
    worker -- updates --> db
    stripe -- forwards events --> api
```

The `docker-compose.override.yml` adds source-mount + hot-reload for dev. Production uses only the base `docker-compose.yml`.

---

## 2. Data model

```mermaid
erDiagram
    USER ||--o{ CART : owns
    USER ||--o{ ORDER : places
    USER ||--o{ CHAT_SESSION : has
    CART ||--o{ CART_ITEM : contains
    PRODUCT ||--o{ VARIANT : has
    PRODUCT ||--o{ INVENTORY_LOG : tracks
    VARIANT ||--o{ CART_ITEM : "in"
    VARIANT ||--o{ ORDER_ITEM : "in"
    ORDER ||--o{ ORDER_ITEM : contains
    ORDER ||--o{ SHIPMENT_EVENT : tracked_by
    CHAT_SESSION ||--o{ CHAT_MESSAGE : has
    EMBEDDING }o--|| PRODUCT : "source_id"

    USER { uuid id PK; text email UK; text password_hash; text role; text name; text phone }
    PRODUCT { uuid id PK; text sku UK; text name; text description; bool active }
    VARIANT { uuid id PK; uuid product_id FK; text size; int price_cents; int stock; bool is_default }
    CART { uuid id PK; uuid user_id FK_nullable; text anon_token UK_nullable }
    CART_ITEM { uuid id PK; uuid cart_id FK; uuid variant_id FK; int qty }
    ORDER { uuid id PK; uuid user_id FK_nullable; uuid order_token UK; jsonb address_snapshot; int total_cents; text status; text payment_intent_id }
    ORDER_ITEM { uuid id PK; uuid order_id FK; uuid variant_id FK; int qty; int unit_price_cents }
    SHIPMENT_EVENT { uuid id PK; uuid order_id FK; text status; text note; timestamp at }
    EMBEDDING { uuid id PK; text source_type; text source_id; text chunk; vector embedding }
    STRIPE_EVENT { text id PK; timestamp received_at }
```

- `cart` is **either** user-owned (`user_id`) **or** anon (`anon_token` cookie). Merge happens on login.
- `order.order_token` is a UUID handed to guests so they can re-open `/orders/guest/<token>` without an account.
- `stripe_event_ids` table enforces webhook idempotency — duplicates are no-ops.
- `embeddings.embedding` is `pgvector(768)` for `nomic-embed-text`.

---

## 3. Auth flow

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant N as Next.js /api/auth/login
    participant A as FastAPI /auth/login
    participant DB as Postgres

    B->>N: POST {email,password}
    N->>A: forward JSON
    A->>DB: SELECT user WHERE email
    A->>A: bcrypt.verify
    A-->>N: 200 {access_token, refresh_token}
    N->>B: Set-Cookie httpOnly cashew_access + cashew_refresh<br/>(Secure in prod, SameSite=Lax)
    Note over B: Tokens never reach JS

    B->>N: any authed request
    N->>N: getAccessToken() from cookie
    N->>A: forward + Authorization: Bearer <jwt>
    A->>A: jose.decode (HS256)
    A->>DB: load user, attach to request
    A-->>N: response
    N-->>B: response (cookies untouched)
```

- Access token: 15 minutes. Refresh token: 30 days.
- The browser never sees the raw JWT — Next.js acts as a same-origin BFF and proxies via the cookie.
- `web/middleware.ts` does a lightweight unsigned decode purely for client-side route gating (`/farmer/*`). The signed verification always happens on the API.

---

## 4. Cart + checkout

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant N as Next.js
    participant A as API /cart, /checkout
    participant S as Stripe (or mock)
    participant DB

    B->>N: POST /api/cart/items (qty, variant)
    N->>A: + cashew_anon_cart cookie (if no user)
    A->>DB: upsert cart, item
    A-->>N: cart
    N->>B: Set-Cookie cashew_anon_cart=<token>

    Note over B,N: User logs in → cart-merge

    B->>N: POST /api/checkout {address}
    N->>A: forward
    A->>DB: snapshot cart → order (status=pending)
    A->>S: PaymentIntent.create or mock_pi_<hex>
    A-->>N: {order_token, client_secret}

    S-->>A: POST /webhooks/stripe (signed)
    A->>A: verify signature + idempotency
    A->>DB: order.status = paid, enqueue tracking sim
```

- When `STRIPE_SECRET_KEY` is empty or malformed (`_stripe_configured()` returns False), the API mints a `mock_pi_<hex>` and the dev-only `/dev/simulate-paid` endpoint marks the order paid.
- Webhook idempotency uses an insert-with-conflict on `stripe_event_ids(id)`.

---

## 5. Chat — guardrails + RAG + tool calling

```mermaid
flowchart TB
    msg[User message]
    guard[Llama Guard 3<br/>safety classifier]
    refusal[SSE: refusal event]
    rag[RAG retrieve<br/>pgvector cosine + tsvector BM25<br/>fused by RRF k=60]
    sys[Build system prompt<br/>role + context]
    loop{Tool loop<br/>llama3.2:3b}
    tools[Role-gated tool registry<br/>guest/customer/farmer]
    stream[Final assistant reply<br/>SSE: token events]
    done[SSE: done]

    msg --> guard
    guard -- unsafe --> refusal
    guard -- safe --> rag
    rag --> sys
    sys --> loop
    loop -- tool_call --> tools
    tools -- tool_result --> loop
    loop -- final --> stream
    stream --> done
```

### Tool registry (`api/app/chat/tools.py`)

| Tool | guest | customer | farmer |
|---|---|---|---|
| `search_products` | ✅ | ✅ | ✅ |
| `get_product` | ✅ | ✅ | ✅ |
| `get_my_orders` | — | ✅ | ✅ |
| `get_order_status` | — | ✅ | ✅ |
| `update_inventory` | — | — | ✅ |
| `set_shipment_status` | — | — | ✅ |

`schemas_for(role)` returns the JSON-Schema tool list passed to Ollama; `impls_for(role)` returns the matching Python coroutines. The dispatcher rejects any tool name the model invents that isn't in the role's list.

### RAG (`api/app/chat/rag.py`)

1. Embed query with `nomic-embed-text` → 768-dim vector.
2. Two parallel SQL queries:
   - pgvector cosine: `ORDER BY embedding <=> CAST(:q AS vector) LIMIT k*3`
   - tsvector BM25: `ts_rank_cd(to_tsvector('english', chunk), plainto_tsquery(...))`
3. Fuse with Reciprocal Rank Fusion (k_rrf = 60); take top-`k`.
4. Inject as `context:` block into the system prompt.

`embeddings` is reseeded idempotently from `FAQ_SEED` + product descriptions.

### SSE event stream

```
event: ack
data: {"session_id":"..."}

event: status
data: {"phase":"retrieving"}

event: tool
data: {"name":"search_products","args":{...}}

event: token
data: {"text":"Our "}

event: token
data: {"text":"premium "}

...

event: done
data: {}
```

Other events: `replace` (full message overwrite when streaming starts), `refusal` (guardrail block), `error` (terminal). The Next.js route handler at `web/app/api/chat/stream/route.ts` forwards `upstream.body` as a ReadableStream with `x-accel-buffering: no` + `cache-control: no-cache, no-transform` to prevent buffering.

---

## 6. Worker (`arq`)

The `worker` service consumes Redis queues and runs:

- **`tracking_sim`** — after an order is paid, advance shipment events on a delay (`pending → packed → in_transit → out_for_delivery → delivered`), inserting rows into `shipment_events` so the customer's `/orders/[id]` page shows progress.
- Hooks for re-embedding catalog changes (rebuild `embeddings` for changed products).

---

## 7. Rate limiting (`api/app/core/rate_limit.py`)

A FastAPI middleware that applies a Redis token-bucket per `(client_ip, route_prefix)`. Default rules:

| Prefix | Limit | Window |
|---|---|---|
| `/auth/login` | 10 | 60 s |
| `/auth/register` | 5 | 300 s |
| `/chat/stream` | 20 | 60 s |
| `/webhooks/stripe` | 120 | 60 s |

Exceeding a bucket returns `429 Too Many Requests` with a `Retry-After` header.

---

## 8. Testing

- `api/tests/test_auth_binding.py` — login → /me round-trip on a fresh user.
- `api/tests/test_role_separation.py` — customer is rejected from `/farmer/*`.
- `api/tests/test_webhook_idempotency.py` — duplicate Stripe event id is a no-op.
- `scripts/smoke.ps1` — 10-step end-to-end PowerShell smoke test (run against a live `docker compose up` stack).

---

## 9. Failure modes & guards

| Scenario | Behavior |
|---|---|
| Missing/placeholder Stripe key | `_stripe_configured()` returns False → mock PaymentIntent path |
| Ollama down / model not pulled | Chat route returns 503; UI shows graceful error toast |
| Llama Guard flags input | SSE `refusal` event with category; no tokens streamed |
| Anon cart cookie deleted mid-session | New empty cart on next request; idempotent |
| Duplicate Stripe webhook | Insert into `stripe_event_ids` fails on PK → return 200 no-op |
| Production start with dev defaults | `RuntimeError` at import time — container fails fast |
| `/login?next=https://evil.com` | Sanitized to `/` |
| Customer hits `/farmer/*` | 403 from API; middleware redirects in UI |

---

## 10. Where to make changes

| Goal | Edit |
|---|---|
| Add a product variant | `api/app/seed_catalog.py`, re-run `python -m app.seed_catalog` |
| Add a new chat tool | `api/app/chat/tools.py` (schema + impl + role list) |
| Tweak RAG ranking | `api/app/chat/rag.py` (`K_RRF`, `RAG_TOP_K`) |
| Adjust rate limits | `api/app/core/rate_limit.py` (`DEFAULT_RULES`) |
| Style tokens | `web/tailwind.config.mjs` (cashew palette, font families) |
| Add a farmer page | `web/app/farmer/<name>/page.tsx` + `web/components/farmer/<Name>Client.tsx` |
| New migration | `cd api && alembic revision --autogenerate -m "..."` |
