"""Business logic for the document vault.

Every operation is scoped to the authenticated user: documents are loaded by
id *and* user_id, so another user's document is indistinguishable from a
missing one (404). Files are stored encrypted (see storage.py); the database
holds metadata, masked numbers and encrypted raw OCR text only.
"""

from __future__ import annotations

import hashlib
import json
from datetime import date, datetime, timezone
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..errors import ApiException
from ..models import ConsentRecord, Portfolio, User, VaultDocument, DocumentEvent
from . import checklist as checklist_module
from . import constants as C
from . import ocr as ocr_module
from . import storage
from .extract import extract_fields, parse_date
from .schemas import DocumentOut, DocumentPatchIn
from .verify import ProfileFacts, verify_document

_MAGICS = (
    ("pdf", "application/pdf", ".pdf", b"%PDF-"),
    ("jpeg", "image/jpeg", ".jpg", b"\xff\xd8\xff"),
    ("png", "image/png", ".png", b"\x89PNG\r\n\x1a\n"),
)


def sniff(data: bytes) -> tuple[str, str, str] | None:
    """(kind, content_type, extension) from magic bytes — never trusts the client."""
    for kind, content_type, extension, magic in _MAGICS:
        if data.startswith(magic):
            return kind, content_type, extension
    return None


async def read_limited(upload: UploadFile, max_bytes: int) -> bytes:
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise ApiException(
                413, "FILE_TOO_LARGE",
                f"This file is larger than the {max_bytes // (1024 * 1024)} MB limit. "
                "Please upload a smaller scan or photo.",
            )
        chunks.append(chunk)
    return b"".join(chunks)


def profile_facts(db: Session, user: User) -> ProfileFacts:
    portfolio = db.get(Portfolio, user.id)
    return ProfileFacts(
        full_name=user.full_name,
        date_of_birth=portfolio.date_of_birth if portfolio else None,
        institution=portfolio.institution if portfolio else None,
        annual_family_income=portfolio.annual_family_income if portfolio else None,
    )


def record_event(db: Session, user_id: str, document_id: str | None, event_type: str, detail: str = "") -> None:
    db.add(DocumentEvent(user_id=user_id, document_id=document_id, event_type=event_type, detail=detail[:300]))


def _record_storage_consent(db: Session, user_id: str) -> None:
    latest = db.scalar(
        select(ConsentRecord)
        .where(ConsentRecord.user_id == user_id, ConsentRecord.purpose == C.PURPOSE_DOCUMENT_STORAGE)
        .order_by(ConsentRecord.id.desc())
        .limit(1)
    )
    if latest is None or not latest.granted:
        db.add(ConsentRecord(
            user_id=user_id, purpose=C.PURPOSE_DOCUMENT_STORAGE, granted=True,
            policy_version=C.POLICY_VERSION,
        ))


def _run_pipeline(db: Session, user: User, doc: VaultDocument, data: bytes, allow_ai: bool) -> None:
    """OCR -> extract -> verify, updating the document row in place."""
    outcome = ocr_module.extract_text(data, doc.content_type, allow_ai=allow_ai)
    image_size = ocr_module.probe_image(data) if doc.content_type.startswith("image/") else None
    extracted = extract_fields(outcome.text, image_size)
    extracted["_ocr_detail"] = outcome.detail
    doc.extracted_json = json.dumps(extracted, ensure_ascii=False)[:5900]
    doc.ocr_text_encrypted = storage.encrypt_text(outcome.text) if outcome.text else None
    doc.ocr_status = outcome.status
    doc.ocr_engine = outcome.engine
    doc.ocr_confidence = outcome.confidence
    doc.ocr_word_count = outcome.word_count
    doc.document_number_masked = extracted.get("document_number_masked")
    doc.issuer = extracted.get("issuer") or extracted.get("institution")
    _apply_verification(db, user, doc)


def _apply_verification(db: Session, user: User, doc: VaultDocument) -> None:
    extracted = _load_json(doc.extracted_json)
    result = verify_document(
        category=doc.category,
        extracted=extracted,
        ocr_status=doc.ocr_status,
        ocr_detail=extracted.get("_ocr_detail", ""),
        ocr_word_count=doc.ocr_word_count,
        ocr_confidence=doc.ocr_confidence,
        user_declared_expiry=doc.user_declared_expiry,
        profile=profile_facts(db, user),
    )
    doc.verification_status = result.status
    doc.verification_summary = result.summary
    doc.verification_json = json.dumps(result.warnings, ensure_ascii=False)[:11900]
    doc.verified_at = datetime.now(timezone.utc)


def _load_json(raw: str | None, default=None):
    if default is None:
        default = {}
    try:
        value = json.loads(raw or "")
        return value if isinstance(value, type(default)) else default
    except (json.JSONDecodeError, TypeError):
        return default


def _effective_expiry(doc: VaultDocument) -> date | None:
    if doc.user_declared_expiry:
        return doc.user_declared_expiry
    extracted = _load_json(doc.extracted_json, {})
    raw = extracted.get("expiry_date")
    return parse_date(raw) if raw else None


def to_out(doc: VaultDocument) -> DocumentOut:
    extracted = _load_json(doc.extracted_json, {})
    warnings = _load_json(doc.verification_json, [])
    spec = C.CATEGORIES.get(doc.category, C.CATEGORIES["other"])
    return DocumentOut(
        id=doc.id,
        title=doc.title,
        category=doc.category,
        category_label=spec["label"],
        original_filename=doc.original_filename,
        content_type=doc.content_type,
        file_extension=doc.file_extension,
        size_bytes=doc.size_bytes,
        sha256=doc.sha256,
        document_number_masked=doc.document_number_masked,
        issuer=doc.issuer,
        user_declared_expiry=doc.user_declared_expiry,
        effective_expiry=_effective_expiry(doc),
        extracted={k: v for k, v in extracted.items() if not k.startswith("_")},
        ocr={
            "status": doc.ocr_status,
            "engine": doc.ocr_engine,
            "confidence": doc.ocr_confidence,
            "word_count": doc.ocr_word_count,
        },
        verification={
            "status": doc.verification_status,
            "status_label": C.STATUS_LABELS.get(doc.verification_status, doc.verification_status),
            "summary": doc.verification_summary,
            "warnings": warnings,
            "disclaimer": C.VERIFICATION_DISCLAIMER,
            "checked_at": doc.verified_at,
        },
        consent={"storage_at": doc.consent_storage_at, "ai_ocr": doc.consent_ai_ocr},
        created_at=doc.created_at,
        updated_at=doc.updated_at,
    )


def get_owned(db: Session, user: User, document_id: str) -> VaultDocument:
    doc = db.get(VaultDocument, document_id)
    if doc is None or doc.user_id != user.id:
        raise ApiException(404, "NOT_FOUND", "Document not found.")
    return doc


def _validate_payload(data: bytes) -> tuple[str, str, str]:
    if not data:
        raise ApiException(422, "VALIDATION_ERROR", "The uploaded file is empty.")
    detected = sniff(data)
    if detected is None:
        raise ApiException(
            415, "FILE_TYPE_NOT_ALLOWED",
            f"Unsupported file type. {C.ALLOWED_EXTENSIONS_DOC}",
        )
    kind, content_type, extension = detected
    if kind in ("jpeg", "png") and ocr_module.probe_image(data) is None:
        raise ApiException(422, "VALIDATION_ERROR", "This image file appears damaged or unreadable. Please try a different copy.")
    return kind, content_type, extension


def _check_quota(db: Session, user_id: str, incoming_bytes: int, replacing: int = 0) -> None:
    used = db.scalar(
        select(func.coalesce(func.sum(VaultDocument.size_bytes), 0)).where(VaultDocument.user_id == user_id)
    ) or 0
    limit = get_settings().document_max_storage_mb_per_user * 1024 * 1024
    if used - replacing + incoming_bytes > limit:
        raise ApiException(
            413, "STORAGE_QUOTA_EXCEEDED",
            f"Your document vault storage limit ({get_settings().document_max_storage_mb_per_user} MB) "
            "would be exceeded. Delete old documents to free space.",
        )


def _default_title(title: str | None, filename: str, category: str) -> str:
    if title and title.strip():
        return title.strip()[:160]
    stem = Path(filename or "").stem.strip()
    return (stem[:160] if stem else C.CATEGORIES[category]["label"])


async def create_document(
    db: Session,
    user: User,
    upload: UploadFile,
    *,
    category: str,
    title: str | None,
    user_declared_expiry: date | None,
    consent_storage: bool,
    consent_ai_ocr: bool,
) -> VaultDocument:
    if category not in C.CATEGORIES:
        raise ApiException(422, "VALIDATION_ERROR", "Select a valid document category.")
    if not consent_storage:
        raise ApiException(
            403, "CONSENT_REQUIRED",
            "Please confirm that you agree to store this document securely in your vault.",
            details={"purpose": C.PURPOSE_DOCUMENT_STORAGE},
        )
    settings = get_settings()
    data = await read_limited(upload, settings.document_max_file_mb * 1024 * 1024)
    _, content_type, extension = _validate_payload(data)
    _check_quota(db, user.id, len(data))

    import uuid

    doc = VaultDocument(
        id=str(uuid.uuid4()),
        user_id=user.id,
        title=_default_title(title, upload.filename or "", category),
        category=category,
        original_filename=(upload.filename or "document")[:255],
        content_type=content_type,
        file_extension=extension,
        size_bytes=len(data),
        sha256=hashlib.sha256(data).hexdigest(),
        storage_path="",
        user_declared_expiry=user_declared_expiry,
        consent_ai_ocr=bool(consent_ai_ocr),
        consent_storage_at=datetime.now(timezone.utc),
    )
    db.add(doc)
    db.flush()
    doc.storage_path = storage.save(user.id, doc.id, data)
    ai_allowed = bool(consent_ai_ocr and settings.document_ai_ocr_enabled and settings.gemini_configured)
    _run_pipeline(db, user, doc, data, allow_ai=ai_allowed)
    _record_storage_consent(db, user.id)
    record_event(db, user.id, doc.id, "uploaded", f"{doc.title} ({category})")
    db.commit()
    db.refresh(doc)
    return doc


def list_documents(
    db: Session, user: User, *, category: str | None, status: str | None, q: str | None
) -> tuple[list[VaultDocument], dict]:
    if category is not None and category not in C.CATEGORIES:
        raise ApiException(422, "VALIDATION_ERROR", "Select a valid document category.")
    if status is not None and status not in C.STATUSES:
        raise ApiException(422, "VALIDATION_ERROR", "Select a valid verification status.")

    all_docs = list(db.scalars(
        select(VaultDocument).where(VaultDocument.user_id == user.id)
        .order_by(VaultDocument.updated_at.desc(), VaultDocument.created_at.desc())
    ))
    summary = {
        "total": len(all_docs),
        "verified": sum(1 for d in all_docs if d.verification_status == C.STATUS_VERIFIED),
        "needs_attention": sum(1 for d in all_docs if d.verification_status == C.STATUS_NEEDS_ATTENTION),
        "expired": sum(1 for d in all_docs if d.verification_status == C.STATUS_EXPIRED),
        "unable_to_verify": sum(1 for d in all_docs if d.verification_status == C.STATUS_UNABLE),
    }

    items = all_docs
    if category:
        items = [d for d in items if d.category == category]
    if status:
        items = [d for d in items if d.verification_status == status]
    if q and q.strip():
        needle = q.strip().lower()
        items = [d for d in items if _matches(d, needle)]
    return items, summary


def _matches(doc: VaultDocument, needle: str) -> bool:
    spec = C.CATEGORIES.get(doc.category, {})
    extracted = _load_json(doc.extracted_json, {})
    haystacks = [
        doc.title, doc.original_filename, spec.get("label", ""), doc.category,
        doc.document_number_masked or "", doc.issuer or "",
        str(extracted.get("name") or ""), str(extracted.get("institution") or ""),
        str(extracted.get("account_number_masked") or ""),
    ]
    return any(needle in h.lower() for h in haystacks if h)


def update_document(db: Session, user: User, doc: VaultDocument, body: DocumentPatchIn) -> VaultDocument:
    renamed = False
    recategorised = False
    fields = body.model_fields_set
    if "title" in fields and body.title is not None:
        new_title = body.title.strip()
        if new_title and new_title != doc.title:
            doc.title = new_title
            renamed = True
    if "category" in fields and body.category is not None and body.category != doc.category:
        doc.category = body.category
        recategorised = True
    expiry_changed = False
    if "user_declared_expiry" in fields and body.user_declared_expiry != doc.user_declared_expiry:
        doc.user_declared_expiry = body.user_declared_expiry
        expiry_changed = True
    if recategorised or expiry_changed:
        _apply_verification(db, user, doc)
    if renamed:
        record_event(db, user.id, doc.id, "renamed", doc.title)
    if recategorised:
        record_event(db, user.id, doc.id, "recategorised", f"{doc.title} -> {doc.category}")
    db.commit()
    db.refresh(doc)
    return doc


async def replace_document(
    db: Session, user: User, doc: VaultDocument, upload: UploadFile, *, consent_storage: bool
) -> VaultDocument:
    if not consent_storage:
        raise ApiException(
            403, "CONSENT_REQUIRED",
            "Please confirm that you agree to store this document securely in your vault.",
            details={"purpose": C.PURPOSE_DOCUMENT_STORAGE},
        )
    settings = get_settings()
    data = await read_limited(upload, settings.document_max_file_mb * 1024 * 1024)
    _, content_type, extension = _validate_payload(data)
    _check_quota(db, user.id, len(data), replacing=doc.size_bytes)

    doc.storage_path = storage.save(user.id, doc.id, data)
    doc.original_filename = (upload.filename or doc.original_filename)[:255]
    doc.content_type = content_type
    doc.file_extension = extension
    doc.size_bytes = len(data)
    doc.sha256 = hashlib.sha256(data).hexdigest()
    doc.consent_storage_at = datetime.now(timezone.utc)
    ai_allowed = bool(doc.consent_ai_ocr and settings.document_ai_ocr_enabled and settings.gemini_configured)
    _run_pipeline(db, user, doc, data, allow_ai=ai_allowed)
    _record_storage_consent(db, user.id)
    record_event(db, user.id, doc.id, "replaced", doc.title)
    db.commit()
    db.refresh(doc)
    return doc


def reverify_document(db: Session, user: User, doc: VaultDocument) -> VaultDocument:
    data = storage.load(doc.storage_path)
    settings = get_settings()
    ai_allowed = bool(doc.consent_ai_ocr and settings.document_ai_ocr_enabled and settings.gemini_configured)
    _run_pipeline(db, user, doc, data, allow_ai=ai_allowed)
    record_event(db, user.id, doc.id, "verified", doc.verification_status)
    db.commit()
    db.refresh(doc)
    return doc


def delete_document(db: Session, user: User, doc: VaultDocument) -> None:
    title = doc.title
    record_event(db, user.id, None, "deleted", title)
    # Detach the audit row from the document before removing files/row.
    storage_path = doc.storage_path
    db.delete(doc)
    db.commit()
    if storage_path:
        storage.secure_delete(storage_path)


def download_bytes(db: Session, user: User, doc: VaultDocument) -> bytes:
    data = storage.load(doc.storage_path)
    record_event(db, user.id, doc.id, "downloaded", doc.title)
    db.commit()
    return data


def categories_out(db: Session, user: User) -> dict:
    settings = get_settings()
    counts: dict[str, int] = {}
    for cat, n in db.execute(
        select(VaultDocument.category, func.count(VaultDocument.id))
        .where(VaultDocument.user_id == user.id)
        .group_by(VaultDocument.category)
    ).all():
        counts[cat] = int(n)
    categories = []
    for key, spec in C.CATEGORIES.items():
        categories.append({
            "key": key,
            "label": spec["label"],
            "description": spec["description"],
            "icon": spec["icon"],
            "expiry_applicable": spec["expiry_applicable"],
            "expected_fields": [label for _, label in spec["fields"]],
            "count": counts.get(key, 0),
        })
    return {
        "categories": categories,
        "allowed_types": ["PDF", "JPG", "JPEG", "PNG"],
        "max_file_mb": settings.document_max_file_mb,
        "max_storage_mb_per_user": settings.document_max_storage_mb_per_user,
        "ai_ocr_available": bool(settings.document_ai_ocr_enabled and settings.gemini_configured and settings.ai_enabled),
        "disclaimer": C.VERIFICATION_DISCLAIMER,
        "consent_notice": (
            "Your documents are encrypted on the server and are only visible to you. "
            "They are never posted to a public blockchain or shared publicly. "
            "OCR reads the document to fill in details — it does not prove official authenticity."
        ),
    }


def run_checklist(db: Session, user: User, scheme_id: str) -> dict | None:
    docs = list(db.scalars(select(VaultDocument).where(VaultDocument.user_id == user.id)))
    return checklist_module.build_checklist(scheme_id, docs)
