"""Persisted notification category preferences (used by reminders and change alerts)."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import NotificationPreference, User
from ..errors import ApiException

PREFERENCE_KEYS = ("deadlines", "documents", "eligibility", "scheme_updates")
DEFAULTS = {key: True for key in PREFERENCE_KEYS}


def get_preferences(db: Session, user: User) -> dict[str, bool]:
    rows = list(db.scalars(
        select(NotificationPreference).where(NotificationPreference.user_id == user.id)
    ).all())
    result = dict(DEFAULTS)
    for row in rows:
        if row.kind in result:
            result[row.kind] = bool(row.enabled)
    return result


def set_preference(db: Session, user: User, key: str, enabled: bool) -> dict[str, bool]:
    if key not in PREFERENCE_KEYS:
        raise ApiException(422, "VALIDATION_ERROR", "Unknown notification preference.")
    row = db.scalar(
        select(NotificationPreference).where(
            NotificationPreference.user_id == user.id,
            NotificationPreference.kind == key,
        )
    )
    if row is None:
        db.add(NotificationPreference(user_id=user.id, kind=key, enabled=enabled))
    else:
        row.enabled = enabled
    db.commit()
    return get_preferences(db, user)
