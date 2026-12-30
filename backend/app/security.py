"""Password hashing (bcrypt), JWT issuing/verification and one-time code hashing."""

import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt

from .config import get_settings

BCRYPT_ROUNDS = 12
ACCESS = "access"
REFRESH = "refresh"


class TokenError(Exception):
    """Raised when a JWT is missing, malformed, expired or of the wrong type."""


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=BCRYPT_ROUNDS)).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


# Equal-cost dummy hash so login timing does not reveal whether an account exists.
DUMMY_HASH = hash_password("dummy-password-for-timing-only")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def create_access_token(user_id: str) -> tuple[str, int]:
    settings = get_settings()
    now = _now()
    lifetime = timedelta(minutes=settings.access_token_minutes)
    payload: dict[str, Any] = {
        "sub": user_id,
        "type": ACCESS,
        "jti": str(uuid.uuid4()),
        "iat": now,
        "exp": now + lifetime,
    }
    token = jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)
    return token, int(lifetime.total_seconds())


def create_refresh_token(user_id: str) -> tuple[str, str, datetime]:
    """Returns (token, session_id, expires_at)."""
    settings = get_settings()
    now = _now()
    expires_at = now + timedelta(days=settings.refresh_token_days)
    session_id = str(uuid.uuid4())
    payload = {
        "sub": user_id,
        "type": REFRESH,
        "jti": session_id,
        "iat": now,
        "exp": expires_at,
    }
    token = jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)
    return token, session_id, expires_at


def decode_token(token: str, expected_type: str) -> dict[str, Any]:
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["exp", "sub", "jti", "type"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise TokenError("Token expired") from exc
    except jwt.PyJWTError as exc:
        raise TokenError("Invalid token") from exc
    if payload.get("type") != expected_type:
        raise TokenError("Wrong token type")
    return payload


def generate_reset_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_reset_code(user_id: str, code: str) -> str:
    """HMAC-SHA256 keyed with the server secret, bound to the user id."""
    key = get_settings().jwt_secret.encode("utf-8")
    return hmac.new(key, f"{user_id}:{code}".encode("utf-8"), hashlib.sha256).hexdigest()
