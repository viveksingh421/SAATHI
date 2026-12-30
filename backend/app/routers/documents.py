"""Document vault endpoints (Phase 6). All routes require a signed-in user and
only ever expose that user's own documents."""

import io
import re
from datetime import date
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..documents import service
from ..documents.schemas import (
    CategoriesOut,
    ChecklistIn,
    ChecklistOut,
    DeleteOut,
    DocumentListOut,
    DocumentOut,
    DocumentPatchIn,
)
from ..errors import ApiException
from ..models import User

router = APIRouter(prefix="/v1/documents", tags=["documents"])


def _safe_filename(filename: str) -> str:
    cleaned = re.sub(r"[^\w.\-]+", "_", filename or "document")
    return cleaned[:120] or "document"


@router.get("/categories", response_model=CategoriesOut)
def list_categories(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.categories_out(db, user)


@router.post("/checklist", response_model=ChecklistOut)
def check_documents(body: ChecklistIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Pre-submission checker: required scheme documents vs. this user's vault."""
    result = service.run_checklist(db, user, body.scheme_id)
    if result is None:
        raise ApiException(404, "SCHEME_NOT_FOUND", "Scheme not found.")
    return result


@router.post("", response_model=DocumentOut, status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    category: str = Form(...),
    title: str | None = Form(default=None),
    user_declared_expiry: date | None = Form(default=None),
    consent_storage: bool = Form(...),
    consent_ai_ocr: bool = Form(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = await service.create_document(
        db, user, file,
        category=category, title=title,
        user_declared_expiry=user_declared_expiry,
        consent_storage=consent_storage,
        consent_ai_ocr=consent_ai_ocr,
    )
    return service.to_out(doc)


@router.get("", response_model=DocumentListOut)
def list_documents(
    category: str | None = Query(default=None),
    status: str | None = Query(default=None),
    q: str | None = Query(default=None, max_length=120),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items, summary = service.list_documents(db, user, category=category, status=status, q=q)
    return {"items": [service.to_out(d) for d in items], "total": len(items), "summary": summary}


@router.get("/{document_id}", response_model=DocumentOut)
def get_document(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return service.to_out(service.get_owned(db, user, document_id))


@router.patch("/{document_id}", response_model=DocumentOut)
def update_document(
    document_id: str, body: DocumentPatchIn,
    user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    doc = service.get_owned(db, user, document_id)
    return service.to_out(service.update_document(db, user, doc, body))


@router.delete("/{document_id}", response_model=DeleteOut)
def delete_document(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    doc = service.get_owned(db, user, document_id)
    doc_id = doc.id
    service.delete_document(db, user, doc)
    return {"deleted": True, "id": doc_id}


@router.get("/{document_id}/download")
def download_document(
    document_id: str,
    inline: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = service.get_owned(db, user, document_id)
    data = service.download_bytes(db, user, doc)
    disposition = "inline" if inline else "attachment"
    filename = _safe_filename(doc.title) + doc.file_extension
    headers = {
        # Title is user-controlled; quote() keeps the header ASCII-safe.
        "Content-Disposition": f"{disposition}; filename=\"{quote(filename)}\"",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
    }
    return StreamingResponse(io.BytesIO(data), media_type=doc.content_type, headers=headers)


@router.post("/{document_id}/verify", response_model=DocumentOut)
def verify_document(document_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Re-run OCR and verification checks on the stored copy."""
    doc = service.get_owned(db, user, document_id)
    return service.to_out(service.reverify_document(db, user, doc))


@router.post("/{document_id}/replace", response_model=DocumentOut)
async def replace_document(
    document_id: str,
    file: UploadFile = File(...),
    consent_storage: bool = Form(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Replace the stored file (e.g. a clearer scan) keeping title/category."""
    doc = service.get_owned(db, user, document_id)
    updated = await service.replace_document(db, user, doc, file, consent_storage=consent_storage)
    return service.to_out(updated)
