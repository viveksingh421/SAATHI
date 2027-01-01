"""Delay detection and grievance draft endpoints (Phase 10 / Feature 10)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from . import service, timelines
from .schemas import ApproveIn, CaseIn, DraftIn, DraftPatchIn

router = APIRouter(prefix="/v1/grievance", tags=["grievance"])


@router.get("/timelines")
def list_timelines():
    return {
        "items": timelines.all_timelines(),
        "simulated": True,
        "notice": timelines.SIMULATED_NOTICE,
        "disclaimer": timelines.DISCLAIMER,
    }


@router.get("/channels")
def list_channels(scheme_id: str | None = None):
    return {"items": timelines.official_channels(scheme_id), "notice": "Only official sources from the curated scheme directory are listed."}


@router.post("/check-delay")
def check_delay(body: CaseIn, user: User = Depends(get_current_user)):
    return service.assess_delay(body)


@router.post("/drafts")
def generate_draft(body: DraftIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.generate_draft(db, user, body)


@router.get("/drafts")
def list_drafts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.list_drafts(db, user)


@router.get("/drafts/{draft_id}")
def get_draft(draft_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.serialize(service.get_owned(db, user, draft_id))


@router.patch("/drafts/{draft_id}")
def patch_draft(
    draft_id: str, body: DraftPatchIn,
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    return service.update_draft(db, user, draft_id, body)


@router.post("/drafts/{draft_id}/approve")
def approve_draft(
    draft_id: str, body: ApproveIn,
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    return service.approve(db, user, draft_id, body.acknowledged)


@router.delete("/drafts/{draft_id}")
def delete_draft(draft_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.delete(db, user, draft_id)
