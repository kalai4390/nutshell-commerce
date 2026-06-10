from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ENV: str = "dev"
    DATABASE_URL: str = "postgresql+asyncpg://cashew:cashew@db:5432/cashew"
    REDIS_URL: str = "redis://redis:6379/0"
    OLLAMA_HOST: str = "http://ollama:11434"

    JWT_SECRET: str = "dev-secret-change-me"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TTL_MIN: int = 15
    REFRESH_TTL_DAYS: int = 30

    STRIPE_SECRET_KEY: str = ""
    STRIPE_WEBHOOK_SECRET: str = ""

    CORS_ORIGINS: str = "http://localhost:3000"

    # Host header allow-list (Host/X-Forwarded-Host). "*" disables the check (dev).
    # In production set to your real domain(s), e.g. "api.example.com,example.com".
    ALLOWED_HOSTS: str = "*"
    # Trust X-Forwarded-For / X-Forwarded-Host from the reverse proxy in front of
    # the API. Only enable when a trusted proxy (Caddy/Nginx/LB) terminates traffic,
    # otherwise clients could spoof their IP to evade rate limits.
    TRUST_PROXY_HEADERS: bool = False
    # Reject request bodies larger than this (bytes). Guards against memory abuse.
    MAX_BODY_BYTES: int = 1_048_576  # 1 MiB

    # --- Database connection pool (per process/worker) ---
    DB_POOL_SIZE: int = 20
    DB_MAX_OVERFLOW: int = 30
    DB_POOL_TIMEOUT: int = 30
    DB_POOL_RECYCLE: int = 1800

    FARMER_EMAIL: str = "farmer@cashew.example"
    FARMER_PASSWORD: str = "changeme123"

    # LLM model names — pulled by the ollama-init sidecar at boot
    OLLAMA_CHAT_MODEL: str = "llama3.2:3b"
    OLLAMA_GUARD_MODEL: str = "llama-guard3:1b"
    OLLAMA_EMBED_MODEL: str = "nomic-embed-text"
    EMBED_DIM: int = 768
    RAG_TOP_K: int = 5
    # Max concurrent in-flight Ollama requests across this worker. Protects the
    # single-node LLM from collapsing under load; excess chat requests get 503.
    OLLAMA_MAX_CONCURRENCY: int = 8
    OLLAMA_TIMEOUT_S: float = 120.0

    @property
    def is_production(self) -> bool:
        """True for any production-like env tag ("prod" or "production")."""
        return self.ENV.strip().lower() in {"prod", "production"}


# Values that must NOT be used in production deployments.
_INSECURE_DEFAULTS = {
    "JWT_SECRET": {"dev-secret-change-me", "please-generate-a-long-random-string"},
    "FARMER_PASSWORD": {"changeme123"},
}


def _assert_production_safe(s: "Settings") -> None:
    """Fail fast if a production deployment is using known-insecure defaults.

    Catches the most common foot-guns before they leak (weak JWT signing key,
    default farmer password, missing Stripe credentials). Only enforced when
    the deployment is production-like (``ENV`` in {prod, production}) so local
    dev stays friction-free.
    """
    if not s.is_production:
        return
    bad: list[str] = []
    if s.JWT_SECRET in _INSECURE_DEFAULTS["JWT_SECRET"] or len(s.JWT_SECRET) < 32:
        bad.append("JWT_SECRET is unset, default, or shorter than 32 chars")
    if s.FARMER_PASSWORD in _INSECURE_DEFAULTS["FARMER_PASSWORD"]:
        bad.append("FARMER_PASSWORD is still the default; rotate before deploy")
    if not s.STRIPE_SECRET_KEY or not s.STRIPE_SECRET_KEY.startswith(("sk_test_", "sk_live_")):
        bad.append("STRIPE_SECRET_KEY missing or malformed for production")
    if not s.STRIPE_WEBHOOK_SECRET or not s.STRIPE_WEBHOOK_SECRET.startswith("whsec_"):
        bad.append("STRIPE_WEBHOOK_SECRET missing or malformed for production")
    if s.ALLOWED_HOSTS.strip() in {"", "*"}:
        bad.append("ALLOWED_HOSTS must be set to your real domain(s) in production")
    if bad:
        raise RuntimeError(
            "Refusing to start in production with insecure configuration:\n  - "
            + "\n  - ".join(bad)
        )


settings = Settings()
_assert_production_safe(settings)
