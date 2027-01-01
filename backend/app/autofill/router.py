"""Smart autofill endpoints (Phase 8 / Feature 8). All routes are authenticated and owner-scoped."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from . import service
from .schemas import ApproveIn, DraftIn, DraftListOut, DraftOut, OverridesIn

router = APIRouter(prefix="/v1/autofill", tags=["autofill"])


@router.get("/drafts", response_model=DraftListOut)
def list_drafts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.list_drafts(db, user)


@router.post("/drafts", response_model=DraftOut)
def create_or_update_draft(body: DraftIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.create_or_update(db, user, body)


@router.get("/drafts/{scheme_id}", response_model=DraftOut)
def get_draft(scheme_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.get_draft(db, user, scheme_id)


@router.patch("/drafts/{scheme_id}", response_model=DraftOut)
def patch_overrides(
    scheme_id: str, body: OverridesIn,
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    return service.update_overrides(db, user, scheme_id, body)


@router.post("/drafts/{scheme_id}/approve", response_model=DraftOut)
def approve_draft(
    scheme_id: str, body: ApproveIn,
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    return service.approve(db, user, scheme_id, body.acknowledged)


@router.delete("/drafts/{scheme_id}")
def delete_draft(scheme_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.delete(db, user, scheme_id)
