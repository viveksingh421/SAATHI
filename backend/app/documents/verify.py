"""AI-assisted (rule-based, explainable) document verification.

Compares the details read from a document (OCR extraction) with the user's
saved profile and with the document's own validity dates, then assigns one
of four statuses:

- verified         — everything we could read matches the profile
- needs_attention  — readable, but something looks off (each reason listed)
- expired          — the validity period has ended
- unable_to_verify — we could not read the document automatically

Every warning carries a plain-language explanation. This never claims OCR
proves official authenticity: a "verified" result only means the readable
details are consistent with the profile.
"""

from __future__ import annotations

import difflib
import re
from dataclasses import dataclass, field
from datetime import date

from . import constants as C
from .extract import parse_date


@dataclass
class ProfileFacts:
    full_name: str | None = None
    date_of_birth: date | None = None
    institution: str | None = None
    annual_family_income: int | None = None


@dataclass
class VerificationOutcome:
    status: str
    summary: str
    warnings: list[dict] = field(default_factory=list)  # {code, severity, field, message}
    effective_expiry: date | None = None


def _norm(text: str) -> str:
    text = re.sub(r"[^a-z0-9 ]", " ", text.lower())
    return re.sub(r"\s+", " ", text).strip()


def name_matches(extracted: str | None, profile_name: str | None) -> bool | None:
    """True/False when both names exist, None when comparison is impossible."""
    if not extracted or not profile_name:
        return None
    a, b = _norm(extracted), _norm(profile_name)
    if not a or not b:
        return None
    if a == b:
        return True
    ta, tb = set(a.split()), set(b.split())
    if tb and tb <= ta:  # every profile token appears in the extracted name
        return True
    if ta and ta <= tb:
        return True
    overlap = len(ta & tb) / max(1, min(len(ta), len(tb)))
    ratio = difflib.SequenceMatcher(None, a, b).ratio()
    return overlap >= 0.66 or ratio >= 0.82


def text_matches(extracted: str | None, expected: str | None) -> bool | None:
    if not extracted or not expected:
        return None
    a, b = _norm(extracted), _norm(expected)
    if not a or not b:
        return None
    if a == b or a in b or b in a:
        return True
    return difflib.SequenceMatcher(None, a, b).ratio() >= 0.55


def _warn(warnings: list[dict], code: str, message: str, field_name: str | None = None, severity: str = "warning"):
    warnings.append({"code": code, "severity": severity, "field": field_name, "message": message})


def verify_document(
    *,
    category: str,
    extracted: dict,
    ocr_status: str,
    ocr_detail: str,
    ocr_word_count: int,
    ocr_confidence: float | None,
    user_declared_expiry: date | None,
    profile: ProfileFacts,
    today: date | None = None,
) -> VerificationOutcome:
    today = today or date.today()
    warnings: list[dict] = []
    spec = C.CATEGORIES.get(category, C.CATEGORIES["other"])
    readable = ocr_status == "done" and ocr_word_count > 0

    # --- Expiry (from the document, or the date the user noted) -------------
    extracted_expiry_raw = extracted.get("expiry_date")
    extracted_expiry = parse_date(extracted_expiry_raw) if extracted_expiry_raw else None
    effective_expiry = user_declared_expiry or extracted_expiry
    expired = effective_expiry is not None and effective_expiry < today
    if expired:
        _warn(
            warnings, "expiry_passed",
            f"This document's validity ended on {effective_expiry.isoformat()} "
            f"({_fmt_date(effective_expiry)}). Upload a renewed copy before applying.",
            "expiry_date", severity="error",
        )
    elif effective_expiry is not None and (effective_expiry - today).days <= C.EXPIRY_WARNING_DAYS:
        _warn(
            warnings, "expiring_soon",
            f"This document expires on {_fmt_date(effective_expiry)} — within {C.EXPIRY_WARNING_DAYS} days. "
            "Consider renewing it so it stays valid during application scrutiny.",
            "expiry_date",
        )

    # --- Readability ---------------------------------------------------------
    if category == "photo":
        width, height = extracted.get("image_width"), extracted.get("image_height")
        if width and height and min(width, height) < C.MIN_IMAGE_SIDE_PX:
            _warn(warnings, "low_resolution",
                  f"This photo is small ({width}×{height}px). A clearer, larger copy is less likely to be rejected.",
                  "readability")
        if not readable and not warnings:
            _warn(warnings, "photo_no_text",
                  "Photographs have no text for OCR to check; the image itself is stored in your vault.",
                  "readability", severity="info")
    elif not readable:
        _warn(warnings, "ocr_unavailable", ocr_detail or "The document text could not be read automatically.", "readability")
    else:
        if ocr_word_count < C.MIN_READABLE_WORDS:
            _warn(warnings, "low_readability",
                  f"Very little text could be read ({ocr_word_count} words). The scan may be blurry, cropped or too small — "
                  "upload a clearer copy if the scheme scrutinises this document.",
                  "readability")
        if ocr_confidence is not None and ocr_confidence < 60:
            _warn(warnings, "low_confidence",
                  f"OCR confidence is low ({ocr_confidence:.0f}%). Some words may have been misread — compare the preview carefully.",
                  "readability")
        width, height = extracted.get("image_width"), extracted.get("image_height")
        if width and height and min(width, height) < C.MIN_IMAGE_SIDE_PX:
            _warn(warnings, "low_resolution",
                  f"This image is small ({width}×{height}px). A larger, clearer scan reads more reliably.",
                  "readability")

    # --- Expected details present? -------------------------------------------
    if readable:
        field_keys = C.CATEGORIES.get(category, {}).get("fields", ())
        for key, label in field_keys:
            present = _field_present(key, extracted, effective_expiry)
            if not present:
                _warn(warnings, "missing_field",
                      f"We could not find the {label} on this document. If it is printed there, a clearer scan may help; "
                      "otherwise check that you uploaded the complete document.",
                      key)

    # --- Cross-checks against the saved profile -------------------------------
    if readable:
        name_ok = name_matches(extracted.get("name"), profile.full_name)
        if name_ok is False:
            _warn(warnings, "name_mismatch",
                  f"The name read on the document (“{extracted.get('name')}”) does not match the name in your "
                  f"profile (“{profile.full_name}”). Applications are usually rejected when names differ — "
                  "check for spelling differences or upload the right document.",
                  "name")
        dob_ok = _dob_matches(extracted.get("date_of_birth"), profile.date_of_birth)
        if dob_ok is False:
            _warn(warnings, "date_mismatch",
                  f"The date of birth read on the document ({_fmt_date(parse_date(extracted['date_of_birth']))}) "
                  f"does not match your profile date of birth ({_fmt_date(profile.date_of_birth)}).",
                  "date_of_birth")
        if category in ("marksheet", "college_id", "institution_certificate"):
            inst_ok = text_matches(extracted.get("institution"), profile.institution)
            if inst_ok is False:
                _warn(warnings, "institution_mismatch",
                      f"The institution read on the document (“{extracted.get('institution')}”) differs from the "
                      f"institution in your profile (“{profile.institution}”). Update your profile or check the document.",
                      "institution")
        if category == "income_certificate":
            doc_income = extracted.get("income_amount")
            if doc_income and profile.annual_family_income:
                diff = abs(doc_income - profile.annual_family_income) / max(1, profile.annual_family_income)
                if diff > 0.25:
                    _warn(warnings, "income_mismatch",
                          f"The income read on the certificate (₹{doc_income:,}) differs from your profile income "
                          f"(₹{profile.annual_family_income:,}) by more than 25%. Make sure both refer to the same "
                          "financial year, or update your profile.",
                          "income_amount")
            elif doc_income and not profile.annual_family_income:
                _warn(warnings, "income_note",
                      f"Income read on the certificate: ₹{doc_income:,}. Your profile does not have an income figure yet — "
                      "add one so scheme matching stays accurate.",
                      "income_amount", severity="info")

    # --- Decide the status -----------------------------------------------------
    if expired:
        status = C.STATUS_EXPIRED
        summary = "This document's validity period has ended. Upload a renewed copy."
    elif category != "photo" and not readable:
        status = C.STATUS_UNABLE
        summary = "We could not read this document automatically. Upload a clearer copy or check it manually."
    elif any(w["severity"] in ("warning", "error") for w in warnings):
        status = C.STATUS_NEEDS_ATTENTION
        count = sum(1 for w in warnings if w["severity"] in ("warning", "error"))
        summary = f"{count} thing{'s' if count != 1 else ''} to check — see the reasons below."
    else:
        status = C.STATUS_VERIFIED
        summary = "The details we could read match your saved profile."

    return VerificationOutcome(status=status, summary=summary, warnings=warnings, effective_expiry=effective_expiry)


def _field_present(key: str, extracted: dict, effective_expiry: date | None) -> bool:
    if key == "expiry_date":
        return effective_expiry is not None
    if key == "document_number":
        return bool(extracted.get("document_number_masked"))
    if key == "account_number":
        return bool(extracted.get("account_number_masked"))
    if key == "income_amount":
        return extracted.get("income_amount") is not None
    if key == "issuer":
        return bool(extracted.get("issuer") or extracted.get("institution"))
    return bool(extracted.get(key))


def _dob_matches(extracted_iso: str | None, profile_dob: date | None) -> bool | None:
    if not extracted_iso or not profile_dob:
        return None
    parsed = parse_date(extracted_iso)
    if parsed is None:
        return None
    # Only flag genuine date-of-birth fields; a document whose only date is an
    # issue date should not be reported as a DOB mismatch. extract.py only sets
    # date_of_birth from a DOB-labelled field, so a direct compare is safe.
    return parsed == profile_dob


def _fmt_date(d: date | None) -> str:
    if d is None:
        return "—"
    return d.strftime("%d %b %Y")
