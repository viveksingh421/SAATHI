"""Runtime settings, loaded from environment variables (see backend/.env.example)."""

import secrets
from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"  # development | production | test
    database_url: str = "sqlite:///./saathi.db"
    # Direct (unpooled) Neon connection string, used only by Alembic migrations
    # (see migrations/env.py). `neon env pull` writes both DATABASE_URL (pooled,
    # for normal app queries) and DATABASE_URL_UNPOOLED (direct, for DDL, which
    # pooled transaction-mode connections can silently mishandle). Optional:
    # migrations fall back to database_url when this is unset.
    database_url_unpooled: str = ""

    @field_validator("database_url", "database_url_unpooled", mode="after")
    @classmethod
    def _normalise_database_url(cls, value: str) -> str:
        """Accept the URLs managed Postgres providers hand out, verbatim.

        Neon/Supabase/Render print ``postgres://…`` (or driver-less
        ``postgresql://…``); SQLAlchemy 2 rejects the legacy scheme and the
        driver-less form without psycopg installed as the default driver, so
        rewrite them to the explicit psycopg3 form. Explicit drivers such as
        ``postgresql+psycopg://`` and SQLite URLs pass through untouched.
        """
        url = value.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://") :]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg://" + url[len("postgresql://") :]
        return url
    # Development convenience: create missing tables at startup. In production run
    # `alembic upgrade head` (see migrations/) and leave this off.
    db_auto_create: bool = True
    # Must be set in production. In development a random key is generated per process
    # (sessions do not survive a restart unless you set this).
    jwt_secret: str = ""
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 30
    reset_code_minutes: int = 15
    reset_code_max_attempts: int = 5
    login_max_failures: int = 5
    login_lockout_minutes: int = 15
    # Dev-only convenience: echo the reset code in the API response so the app can be tested
    # without an email/SMS provider. Ignored (forced off) in production.
    expose_reset_code: bool = False
    cors_origins: str = "http://localhost:8081,http://localhost:19006"

    # Document vault (Phase 6). Files are Fernet-encrypted at rest; the raw OCR
    # text stored in the database is encrypted with the same key.
    # DOCUMENT_ENCRYPTION_KEY is a Fernet key (generate with:
    # python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())").
    # In development (non-production) it falls back to a key derived from JWT_SECRET;
    # production must set an explicit, stable key or stored files become unreadable.
    document_storage_dir: str = "data/vault"
    document_encryption_key: str = ""
    document_max_file_mb: int = 10
    document_max_storage_mb_per_user: int = 100
    # Optional AI-vision OCR fallback (needs GEMINI_API_KEY and per-upload user consent).
    document_ai_ocr_enabled: bool = False

    # AI assistant (server-side only — GEMINI_API_KEY must never reach the mobile client).
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"
    ai_enabled: bool = True
    ai_max_history_messages: int = 40
    ai_replan_limit: int = 2

    # Phase 7 — Scheme Change Impact Detector.
    # 0 disables the in-process periodic scan; the /v1/scheme-changes/refresh endpoint
    # and `python -m app.changes.jobs --once` always work.
    change_monitor_interval_minutes: int = 0

    # Phase 11 — Smart reminders. 0 disables the in-process loop; the /v1/reminders/refresh
    # endpoint and `python -m app.reminders.jobs --once` always work.
    reminder_scan_interval_minutes: int = 0
    reminder_deadline_window_days: int = 45
    reminder_document_expiry_days: int = 30

    # Password-reset delivery (optional SMTP; no secrets are hardcoded). When unset,
    # development logs the code and production refuses to leak it.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""

    # Phase 13 — payment-history demo mode. Only `local_demo` (local hash chain) is
    # implemented; Polygon/Hyperledger require real infrastructure and are not simulated.
    blockchain_mode: str = "local_demo"

    # Demo seed script (`python -m app.seed_demo`). Never enabled implicitly.
    allow_demo_seed: bool = False
    demo_user_email: str = "demo@schemesaathi.in"
    demo_user_password: str = ""

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key.strip())

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if not settings.jwt_secret:
        if settings.is_production:
            raise RuntimeError("JWT_SECRET must be set when APP_ENV=production")
        settings.jwt_secret = secrets.token_urlsafe(48)
    if len(settings.jwt_secret) < 32 and settings.is_production:
        raise RuntimeError("JWT_SECRET must be at least 32 characters in production")
    if settings.is_production:
        settings.expose_reset_code = False
        if not settings.document_encryption_key.strip():
            raise RuntimeError(
                "DOCUMENT_ENCRYPTION_KEY must be set when APP_ENV=production "
                "(stored documents are encrypted with it; losing it loses the vault)"
            )
    return settings
