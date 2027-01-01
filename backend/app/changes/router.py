"""REST API for the Scheme Change Impact Detector (Phase 7).

Public routes expose the clearly-labelled sample update feed. Personalised impact
routes require authentication and `scheme_matching` consent; they never return
another user's notifications and never fabricate official government updates.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..errors import ApiException
from ..models import User
from . import detector
from .sample_updates import get_update, public_payload

router = APIRouter(prefix="/v1/scheme-changes", tags=["scheme-changes"])


@router.get("")
def list_updates(scheme_id: str | None = None, change_type: str | None = None):
    payload = public_payload()
    items = payload["items"]
    if scheme_id:
        items = [u for u in items if u["schemeId"] == scheme_id]
    if change_type:
        items = [u for u in items if change_type in u["changeTypes"]]
    payload["items"] = items
    payload["total"] = len(items)
    return payload


@router.get("/impact")
def personalised_impact(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return detector.impact_response(db, user)


@router.post("/refresh")
def refresh_impact(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return detector.impact_response(db, user)


@router.post("/notifications/read-all")
def read_all(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return detector.mark_all_read(db, user)


@router.patch("/notifications/{notification_id}/read")
def mark_read(notification_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return detector.mark_read(db, user, notification_id)


@router.delete("/notifications/{notification_id}")
def dismiss(notification_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return detector.dismiss(db, user, notification_id)


@router.get("/{update_id}")
def get_change_update(update_id: str):
    update = get_update(update_id)
    if update is None:
        raise ApiException(404, "NOT_FOUND", "Scheme update not found.")
    return {
        **update,
        "notice": "SIMULATED DEMO — not an official government notification.",
        "disclaimer": "Confirm current rules on the official portal before acting.",
    }
