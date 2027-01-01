"""Smart reminders endpoints (Phase 11 / Feature 3)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from pydantic import BaseModel, ConfigDict

from ..models import User
from . import preferences, service

router = APIRouter(prefix="/v1/reminders", tags=["reminders"])


class PreferenceIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    key: str
    enabled: bool


@router.get("/preferences")
def get_prefs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"items": preferences.get_preferences(db, user)}


@router.patch("/preferences")
def set_pref(body: PreferenceIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"items": preferences.set_preference(db, user, body.key, body.enabled)}


@router.get("")
def get_reminders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.list_reminders(db, user)


@router.post("/refresh")
def refresh_reminders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    result = service.generate_reminders(db, user)
    return {**service.list_reminders(db, user), "refresh": result}


@router.post("/read-all")
def read_all(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.mark_all_read(db, user)


@router.patch("/{reminder_id}/read")
def read_one(reminder_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.mark_read(db, user, reminder_id)


@router.delete("/{reminder_id}")
def dismiss_one(reminder_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.dismiss(db, user, reminder_id)
