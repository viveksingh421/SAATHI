"""Runtime settings, loaded from environment variables (see backend/.env.example)."""

import secrets
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"  # development | production | test
    database_url: str = "sqlite:///./saathi.db"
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

    # AI assistant (server-side only — GEMINI_API_KEY must never reach the mobile client).
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"
    ai_enabled: bool = True
    ai_max_history_messages: int = 40
    ai_replan_limit: int = 2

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
    return settings
