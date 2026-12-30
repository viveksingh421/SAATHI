from fastapi import Depends, Header
from sqlalchemy.orm import Session

from .db import get_db
from .errors import ApiException
from .models import User
from .security import ACCESS, TokenError, decode_token


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    """Protects a route: requires a valid, unexpired access JWT for an active user."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise ApiException(401, "UNAUTHORIZED", "Sign in to continue.")
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = decode_token(token, ACCESS)
    except TokenError as exc:
        code = "TOKEN_EXPIRED" if "expired" in str(exc).lower() else "INVALID_TOKEN"
        raise ApiException(401, code, "Your session has expired. Please sign in again.") from exc
    user = db.get(User, payload["sub"])
    if user is None or not user.is_active:
        raise ApiException(401, "UNAUTHORIZED", "Sign in to continue.")
    return user
