"""Rejection analysis endpoints (Phase 9 / Feature 9). All routes are authenticated and owner-scoped."""

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import User
from . import service
from .schemas import TextAnalysisIn

router = APIRouter(prefix="/v1/rejection", tags=["rejection"])


@router.post("/analyze")
def analyze_text(body: TextAnalysisIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Explain a rejection reason typed by the citizen; confirmed vs possible are kept separate."""
    return service.analyse_text(db, user, body.text, body.scheme_id)


@router.post("/analyze-notice")
async def analyze_notice(
    file: UploadFile = File(...),
    scheme_id: str | None = Form(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Read a PDF/JPG/PNG rejection notice in memory (never stored) and explain it."""
    return await service.analyse_notice(db, user, file, scheme_id)


@router.get("/analyses")
def list_analyses(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.list_analyses(db, user)


@router.get("/analyses/{analysis_id}")
def get_analysis(analysis_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service._with_id(service.get_owned(db, user, analysis_id))


@router.delete("/analyses/{analysis_id}")
def delete_analysis(analysis_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.delete(db, user, analysis_id)
