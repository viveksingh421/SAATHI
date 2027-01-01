"""Smart autofill for sample application drafts.

Privacy & safety rules enforced here (not in routes):
- `consent_autofill=True` is required on every draft generation/update.
- Portfolio fields are read only with `portfolio_storage` consent; sensitive fields
  additionally need `sensitive_data` consent; vault documents only with
  `document_storage` consent and only the user's own rows.
- Only *verified*OCR fields can auto-populate a value. Expired / needs-attention /
  unreadable documents produce an empty field with a plain-language warning instead.
- Numbers copied from documents are already masked (`XXXX-XXXX-1234`). No full bank
  details, OTPs, portal passwords or PINs are ever read or stored.
- Drafts are SIMULATED sample forms for the citizen to review; nothing is submitted
  to any government portal. Approval only records the user's own acknowledgement.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..documents import checklist as checklist_module
from ..documents import constants as C
from ..documents import service as document_service
from ..errors import ApiException
from ..models import ApplicationDraft, ConsentRecord, Portfolio, User, VaultDocument
from ..portfolio import service as portfolio_service
from ..portfolio.constants import PURPOSE_SENSITIVE, PURPOSE_STORAGE
from ..schemes.catalogue import DISCLAIMER, get_scheme
from .schemas import DraftFieldOut, DraftIn, DraftListItemOut, DraftOut, DraftSummaryOut, OverridesIn

NOTICE = (
    "SIMULATED SAMPLE DRAFT: these fields are prepared from your consented portfolio and "
    "verified documents so you can review them before filling the official portal. "
    "Scheme Saathi never submits applications or payments on your behalf."
)

# (field key, display label, applicable-to-scheme predicate)
_SPEC_ORDER: tuple[tuple[str, str], ...] = (
    ("full_name", "Full name"),
    ("date_of_birth", "Date of birth (YYYY-MM-DD)"),
    ("gender", "Gender"),
    ("state", "State"),
    ("district", "District"),
    ("address", "Address"),
    ("education_level", "Current education level"),
    ("institution", "School / college / institution"),
    ("academic_year", "Academic year"),
    ("previous_score_percent", "Previous exam percentage"),
    ("annual_family_income", "Annual family income (₹ per year)"),
    ("category", "Category (if applicable)"),
    ("disability_status", "Disability status (if applicable)"),
    ("identity_number_masked", "Identity / Aadhaar number (masked)"),
    ("account_number_masked", "Bank account number (masked)"),
)

# Which extracted OCR field and vault categories can supply a portfolio field.
_DOC_FIELD_MAP: dict[str, tuple[str, tuple[str, ...] | None]] = {
    "full_name": ("name", None),
    "date_of_birth": ("date_of_birth", None),
    "address": ("address", None),
    "institution": ("institution", ("institution_certificate", "college_id", "marksheet")),
    "annual_family_income": ("income_amount", ("income_certificate",)),
    "category": ("caste_category", ("caste_certificate",)),
    "identity_number_masked": ("document_number_masked", ("aadhaar_identity",)),
    "account_number_masked": ("account_number_masked", ("bank_document",)),
}

_SENSITIVE_KEYS = frozenset({"category", "disability_status"})
_STATUS_RANK = {
    C.STATUS_VERIFIED: 0,
    C.STATUS_NEEDS_ATTENTION: 1,
    C.STATUS_UNABLE: 2,
    C.STATUS_EXPIRED: 3,
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _require_scheme(scheme_id: str) -> dict:
    scheme = get_scheme(scheme_id)
    if scheme is None:
        raise ApiException(404, "SCHEME_NOT_FOUND", "Scheme not found.")
    return scheme


def _applicable_keys(scheme: dict) -> set[str]:
    keys = {"full_name", "date_of_birth", "state", "district", "address",
            "identity_number_masked", "account_number_masked"}
    if scheme["genderRequirement"] != "Any":
        keys.add("gender")
    if "Any" not in scheme["educationLevels"]:
        keys.update({"education_level", "institution", "academic_year", "previous_score_percent"})
    if scheme["incomeRequirement"]["maxAnnualIncomeInr"] is not None:
        keys.add("annual_family_income")
    if scheme["categoryRequirement"]:
        keys.add("category")
    if scheme.get("disabilityRequirement"):
        keys.add("disability_status")
    return keys


def _required_keys(scheme: dict) -> set[str]:
    required = {"full_name", "date_of_birth"}
    if scheme["state"]:
        required.add("state")
    if "Any" not in scheme["educationLevels"]:
        required.update({"education_level", "institution"})
    if scheme["incomeRequirement"]["maxAnnualIncomeInr"] is not None:
        required.add("annual_family_income")
    return required


def _clean_overrides(raw: dict[str, str], allowed_keys: set[str]) -> dict[str, str]:
    cleaned: dict[str, str] = {}
    for key, value in raw.items():
        if not isinstance(key, str) or key not in allowed_keys:
            raise ApiException(422, "VALIDATION_ERROR", f"'{key}' is not a supported application field.")
        if not isinstance(value, str):
            raise ApiException(422, "VALIDATION_ERROR", f"'{key}' must be text.")
        text = value.strip()[:160]
        if text:
            cleaned[key] = text
    return cleaned


def _portfolio_value(
    key: str,
    user: User,
    portfolio: Portfolio | None,
    can_read_portfolio: bool,
    can_read_sensitive: bool,
) -> str | None:
    if key in _SENSITIVE_KEYS and not can_read_sensitive:
        return None
    if key == "full_name":
        return user.full_name
    if key == "state":
        return user.state
    if key == "district":
        return user.district
    if not can_read_portfolio or portfolio is None:
        return None
    value = getattr(portfolio, key, None)
    if value is None:
        return None
    if key == "date_of_birth":
        return value.isoformat()
    if isinstance(value, float):
        return f"{value:g}"
    return str(value)


def _doc_value(key: str, extracted: dict) -> str | None:
    extracted_key, _ = _DOC_FIELD_MAP[key]
    value = extracted.get(extracted_key)
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        return f"{int(value)}" if float(value).is_integer() else f"{value:g}"
    return str(value)[:160]


def _document_candidate(key: str, docs: list[VaultDocument]) -> tuple[VaultDocument, str, bool] | None:
    """Return (document, value, is_verified) for the best vault match for one field."""
    _, allowed_categories = _DOC_FIELD_MAP[key]
    candidates = [
        doc for doc in docs
        if (allowed_categories is None or doc.category in allowed_categories)
    ]
    candidates.sort(key=lambda d: (_STATUS_RANK.get(d.verification_status, 9), d.created_at))
    for doc in candidates:
        if doc.verification_status not in (C.STATUS_VERIFIED, C.STATUS_NEEDS_ATTENTION, C.STATUS_EXPIRED, C.STATUS_UNABLE):
            continue
        extracted = json.loads(doc.extracted_json or "{}")
        if not isinstance(extracted, dict):
            continue
        value = _doc_value(key, extracted)
        if value is not None:
            return doc, value, doc.verification_status == C.STATUS_VERIFIED
    return None


def _build_fields(
    scheme: dict,
    user: User,
    portfolio: Portfolio | None,
    docs: list[VaultDocument],
    overrides: dict[str, str],
    can_read_portfolio: bool,
    can_read_sensitive: bool,
    can_read_docs: bool,
) -> list[DraftFieldOut]:
    applicable = _applicable_keys(scheme)
    required = _required_keys(scheme)
    doc_pool = docs if can_read_docs else []
    fields: list[DraftFieldOut] = []

    for key, label in _SPEC_ORDER:
        if key not in applicable:
            continue
        if key in overrides:
            fields.append(DraftFieldOut(
                key=key, label=label, value=overrides[key], required=key in required,
                source="user", source_detail=None, confidence="manual",
            ))
            continue

        portfolio_val = _portfolio_value(key, user, portfolio, can_read_portfolio, can_read_sensitive)
        if portfolio_val:
            fields.append(DraftFieldOut(
                key=key, label=label, value=portfolio_val, required=key in required,
                source="portfolio", source_detail="My Portfolio", confidence="verified",
            ))
            continue

        candidate = _document_candidate(key, doc_pool) if key in _DOC_FIELD_MAP else None
        if candidate is not None:
            doc, value, is_verified = candidate
            if is_verified:
                fields.append(DraftFieldOut(
                    key=key, label=label, value=value, required=key in required,
                    source="document", source_detail=doc.title, confidence="verified",
                ))
            else:
                status_label = C.STATUS_LABELS.get(doc.verification_status, doc.verification_status)
                fields.append(DraftFieldOut(
                    key=key, label=label, value="", required=key in required,
                    source="document", source_detail=doc.title, confidence="attention",
                    reason=(f"“{doc.title}” has readable text ({status_label}). Confirm this detail "
                            "yourself or upload a clearer, valid copy — it was not autofilled."),
                ))
            continue

        if key in _SENSITIVE_KEYS and not can_read_sensitive:
            reason = "Add this in My Portfolio after enabling sensitive-data consent."
        elif not can_read_portfolio and key not in ("full_name", "state", "district"):
            reason = "Enable portfolio storage consent to reuse your saved details here."
        elif key in _DOC_FIELD_MAP:
            reason = "Add this in My Portfolio or upload a verified document containing it."
        else:
            reason = "Add this in My Portfolio to reuse it for future applications."
        fields.append(DraftFieldOut(
            key=key, label=label, value="", required=key in required,
            source="empty", source_detail=None, confidence="manual", reason=reason,
        ))
    return fields


def _summary(fields: list[DraftFieldOut]) -> DraftSummaryOut:
    return DraftSummaryOut(
        total=len(fields),
        filled=sum(1 for f in fields if f.value),
        needs_review=sum(1 for f in fields if f.confidence == "attention"),
        missing=sum(1 for f in fields if not f.value),
        required_missing=sum(1 for f in fields if f.required and not f.value),
    )


def _load_overrides(draft: ApplicationDraft) -> dict[str, str]:
    try:
        value = json.loads(draft.overrides_json or "{}")
        return {str(k): str(v) for k, v in value.items()} if isinstance(value, dict) else {}
    except (json.JSONDecodeError, TypeError):
        return {}


def _serialize(
    db: Session,
    draft: ApplicationDraft,
    user: User,
    scheme: dict,
    saved_overrides: dict[str, str],
    doc_rows: list[VaultDocument],
    can_read_portfolio: bool,
    can_read_sensitive: bool,
    can_read_docs: bool,
) -> DraftOut:
    portfolio = db.get(Portfolio, user.id)
    fields = _build_fields(
        scheme, user, portfolio, doc_rows, saved_overrides,
        can_read_portfolio, can_read_sensitive, can_read_docs,
    )
    return DraftOut(
        id=draft.id,
        scheme_id=draft.scheme_id,
        scheme_title=scheme["shortTitle"] or scheme["title"],
        official_url=scheme["officialUrl"],
        official_source_label=scheme["officialSourceLabel"],
        status=draft.status,  # type: ignore[arg-type]
        fields=fields,
        summary=_summary(fields),
        documents=checklist_module.build_checklist(draft.scheme_id, doc_rows),
        consent_autofill_at=draft.consent_autofill_at,
        created_at=draft.created_at,
        updated_at=draft.updated_at,
        approved_at=draft.approved_at,
        notice=NOTICE,
        disclaimer=DISCLAIMER,
    )


def _has_document_storage_consent(db: Session, user_id: str) -> bool:
    """`document_storage` lives outside portfolio consents, so check its append-only log directly."""
    row = db.scalar(
        select(ConsentRecord)
        .where(ConsentRecord.user_id == user_id, ConsentRecord.purpose == C.PURPOSE_DOCUMENT_STORAGE)
        .order_by(ConsentRecord.id.desc())
        .limit(1)
    )
    return bool(row and row.granted)


def _context(db: Session, user: User) -> tuple[Portfolio | None, list[VaultDocument], bool, bool, bool]:
    can_read_portfolio = portfolio_service.has_consent(db, user.id, PURPOSE_STORAGE)
    can_read_sensitive = portfolio_service.has_consent(db, user.id, PURPOSE_SENSITIVE)
    can_read_docs = _has_document_storage_consent(db, user.id)
    portfolio = db.get(Portfolio, user.id) if can_read_portfolio else None
    docs = (
        list(db.scalars(select(VaultDocument).where(VaultDocument.user_id == user.id)))
        if can_read_docs else []
    )
    return portfolio, docs, can_read_portfolio, can_read_sensitive, can_read_docs


def _get_owned(db: Session, user: User, scheme_id: str) -> ApplicationDraft:
    draft = db.scalar(
        select(ApplicationDraft).where(
            ApplicationDraft.user_id == user.id, ApplicationDraft.scheme_id == scheme_id
        )
    )
    if draft is None:
        raise ApiException(404, "NOT_FOUND", "No application draft found for this scheme.")
    return draft


def create_or_update(db: Session, user: User, body: DraftIn) -> DraftOut:
    if not body.consent_autofill:
        raise ApiException(
            403, "CONSENT_REQUIRED",
            "Please agree to reuse your saved details before preparing an autofilled draft.",
            details={"purpose": "autofill"},
        )
    scheme = _require_scheme(body.scheme_id)
    allowed = _applicable_keys(scheme) | _required_keys(scheme)
    overrides = _clean_overrides(body.overrides, allowed)
    _, _, can_read_portfolio, can_read_sensitive, can_read_docs = _context(db, user)

    draft = db.scalar(
        select(ApplicationDraft).where(
            ApplicationDraft.user_id == user.id, ApplicationDraft.scheme_id == body.scheme_id
        )
    )
    if draft is None:
        draft = ApplicationDraft(user_id=user.id, scheme_id=body.scheme_id)
        db.add(draft)
    draft.overrides_json = json.dumps(overrides, ensure_ascii=False)
    draft.consent_autofill_at = _now()
    # Editing a draft requires a fresh review, so approval is reset.
    if draft.status == "approved":
        draft.status = "draft"
        draft.approved_at = None
    db.commit()
    db.refresh(draft)
    return get_draft(db, user, body.scheme_id)


def update_overrides(db: Session, user: User, scheme_id: str, body: OverridesIn) -> DraftOut:
    scheme = _require_scheme(scheme_id)
    draft = _get_owned(db, user, scheme_id)
    allowed = _applicable_keys(scheme) | _required_keys(scheme)
    draft.overrides_json = json.dumps(_clean_overrides(body.overrides, allowed), ensure_ascii=False)
    if draft.status == "approved":
        draft.status = "draft"
        draft.approved_at = None
    draft.updated_at = _now()
    db.commit()
    return get_draft(db, user, scheme_id)


def get_draft(db: Session, user: User, scheme_id: str) -> DraftOut:
    scheme = _require_scheme(scheme_id)
    draft = _get_owned(db, user, scheme_id)
    _, docs, can_read_portfolio, can_read_sensitive, can_read_docs = _context(db, user)
    return _serialize(
        db, draft, user, scheme, _load_overrides(draft), docs,
        can_read_portfolio, can_read_sensitive, can_read_docs,
    )


def list_drafts(db: Session, user: User) -> dict:
    rows = list(db.scalars(
        select(ApplicationDraft)
        .where(ApplicationDraft.user_id == user.id)
        .order_by(ApplicationDraft.updated_at.desc())
    ).all())
    _, docs, can_read_portfolio, can_read_sensitive, can_read_docs = _context(db, user)
    portfolio = db.get(Portfolio, user.id)
    items: list[DraftListItemOut] = []
    for row in rows:
        scheme = get_scheme(row.scheme_id)
        if scheme is None:
            continue
        fields = _build_fields(
            scheme, user, portfolio, docs, _load_overrides(row),
            can_read_portfolio, can_read_sensitive, can_read_docs,
        )
        summary = _summary(fields)
        items.append(DraftListItemOut(
            id=row.id,
            scheme_id=row.scheme_id,
            scheme_title=scheme["shortTitle"] or scheme["title"],
            status=row.status,  # type: ignore[arg-type]
            required_missing=summary.required_missing,
            needs_review=summary.needs_review,
            updated_at=row.updated_at,
            approved_at=row.approved_at,
        ))
    return {"items": items, "total": len(items)}


def approve(db: Session, user: User, scheme_id: str, acknowledged: bool) -> DraftOut:
    if not acknowledged:
        raise ApiException(
            400, "APPROVAL_REQUIRED",
            "Please confirm that you have reviewed every field before approving this sample draft.",
        )
    draft = _get_owned(db, user, scheme_id)
    if draft.status != "approved":
        draft.status = "approved"
        draft.approved_at = _now()
        draft.updated_at = draft.approved_at
        document_service.record_event(
            db, user.id, None, "autofill_approved",
            f"Reviewed sample draft for {scheme_id} (not submitted)",
        )
        db.commit()
    return get_draft(db, user, scheme_id)


def delete(db: Session, user: User, scheme_id: str) -> dict:
    draft = _get_owned(db, user, scheme_id)
    db.delete(draft)
    db.commit()
    return {"deleted": True, "schemeId": scheme_id}
