"""Rejection analysis pipeline (Feature 9).

Flow: read the citizen's text or OCR their rejection notice in memory → extract *only*
explicitly stated reasons as `confirmedReasons` → add indicative `possibleCauses` from
consented portfolio/vault checks (and optionally Gemini, clearly labelled AI possibilities)
→ produce a corrective document checklist, plain-language summary and official help channels.

The uploaded notice/file and raw OCR text are NEVER persisted. Only the structured result
is saved in `rejection_analyses`, scoped to the authenticated user.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone

from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..documents import checklist as checklist_module
from ..documents import constants as C
from ..documents import ocr as ocr_module
from ..documents import service as document_service
from ..errors import ApiException
from ..models import RejectionAnalysis, User, VaultDocument
from ..portfolio import service as portfolio_service
from ..portfolio.constants import PURPOSE_STORAGE
from ..schemes import catalogue
from . import rules

logger = logging.getLogger("saathi.rejection")

AI_SYSTEM = (
    "You help explain possible mistakes to check after a government scheme application rejection. "
    "HARD RULES: (1) Never claim to know the official rejection reason — only the authority does. "
    "(2) Suggest at most 3 short, general possibilities to verify (e.g. document validity, "
    "name/date mismatch, pending verification, income certificate date). "
    "(3) One possibility per line, plain English, no bullet markers, no URLs, no scheme-specific "
    "rules or amounts. (4) Do not mention eligibility approval or promise a successful appeal."
)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _ai_possibilities(text: str) -> list[str]:
    """Optional Gemini suggestions; gracefully degrades to local rules when unavailable."""
    settings = get_settings()
    if not settings.ai_enabled or not settings.gemini_configured:
        return []
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(timeout=15_000),
        )
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=[f"Rejection remark provided by the applicant:\n{text[:2500]}\n\nPossible mistakes to check:"],
            config=types.GenerateContentConfig(
                system_instruction=AI_SYSTEM,
                temperature=0.0,
                max_output_tokens=260,
            ),
        )
        lines = [line.strip(" -*•\t\r\n")[:220] for line in (response.text or "").splitlines()]
        return [line for line in lines if 15 <= len(line)][:3]
    except Exception as exc:  # pragma: no cover - network/key dependent
        logger.info("Gemini rejection suggestions unavailable, using local rules: %s", exc)
        return []


def _resolve_scheme(text: str, scheme_id: str | None) -> tuple[dict | None, str | None]:
    schemes = catalogue.all_schemes()
    if scheme_id:
        return catalogue.get_scheme(scheme_id), None
    inferred = rules.infer_scheme_id(text, schemes)
    if inferred:
        return catalogue.get_scheme(inferred), (
            "We guessed the scheme from your text — confirm it is the right one before acting."
        )
    return None, None


def _build_result(
    *,
    text: str,
    source_type: str,
    scheme_id: str | None,
    ocr: dict | None,
    db: Session,
    user: User,
) -> dict:
    scheme, scheme_note = _resolve_scheme(text, scheme_id)
    can_read_portfolio = portfolio_service.has_consent(db, user.id, PURPOSE_STORAGE)
    profile = portfolio_service.build_engine_profile(db, user)
    from ..models import ConsentRecord
    doc_consent_row = db.scalar(
        select(ConsentRecord)
        .where(ConsentRecord.user_id == user.id, ConsentRecord.purpose == C.PURPOSE_DOCUMENT_STORAGE)
        .order_by(ConsentRecord.id.desc())
        .limit(1)
    )
    docs = (
        list(db.scalars(select(VaultDocument).where(VaultDocument.user_id == user.id)).all())
        if doc_consent_row and doc_consent_row.granted else []
    )

    confirmed = rules.extract_confirmed(text)
    confirmed_codes = {item["code"] for item in confirmed}
    checklist = checklist_module.build_checklist(scheme["id"], docs) if scheme else None
    possible = rules.indicative_causes(
        scheme=scheme,
        profile=profile,
        checklist=checklist,
        confirmed_codes=confirmed_codes,
    )
    for suggestion in _ai_possibilities(text):
        if not any(suggestion.lower() in p["explanation"].lower() for p in possible):
            possible.append({
                "code": "ai_possibility",
                "title": "Possible mistake to verify (AI suggestion)",
                "explanation": suggestion,
                "suggestedAction": "Compare this with the exact remark on the official portal before acting.",
                "basis": "ai_possibility",
            })
    possible = possible[:6]

    actions: list[str] = []
    for item in confirmed:
        if item["correctiveAction"] not in actions:
            actions.append(item["correctiveAction"])
    for item in possible[:3]:
        if item["suggestedAction"] not in actions:
            actions.append(item["suggestedAction"])
    if not actions:
        actions.append("Read the exact rejection remark on the official portal before making changes.")

    notices: list[str] = []
    if scheme_note:
        notices.append(scheme_note)
    if not can_read_portfolio:
        notices.append("Enable portfolio storage consent to include checks against your saved details.")
    if ocr and ocr.get("status") != "done":
        notices.append(ocr.get("detail") or "The notice could not be read automatically.")

    return {
        "status": "analysed",
        "sourceType": source_type,
        "schemeId": scheme["id"] if scheme else None,
        "schemeTitle": (scheme["shortTitle"] or scheme["title"]) if scheme else None,
        "officialUrl": scheme["officialUrl"] if scheme else None,
        "ocr": ocr,
        "isOfficialDecision": False,
        "simulated": False,
        "confirmedReasons": confirmed,
        "possibleCauses": possible,
        "plainLanguageSummary": rules.plain_summary(confirmed, possible),
        "correctiveActions": actions[:6],
        "documentChecklist": checklist,
        "officialAssistance": rules.official_assistance(scheme),
        "notice": " ".join(notices) if notices else None,
        "disclaimer": rules.DISCLAIMER,
    }


def _persist(db: Session, user: User, source_type: str, result: dict) -> RejectionAnalysis:
    row = RejectionAnalysis(
        user_id=user.id,
        scheme_id=result.get("schemeId"),
        source_type=source_type,
        status=result["status"],
        ocr_engine=(result.get("ocr") or {}).get("engine", "none"),
        ocr_status=(result.get("ocr") or {}).get("status", "none"),
        result_json=json.dumps(result, ensure_ascii=False)[:15900],
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def _with_id(row: RejectionAnalysis) -> dict:
    data = json.loads(row.result_json or "{}")
    return {
        "id": row.id,
        "createdAt": row.created_at.isoformat() if row.created_at else None,
        **data,
    }


def analyse_text(db: Session, user: User, text: str, scheme_id: str | None = None) -> dict:
    cleaned = " ".join(text.split())
    if len(cleaned) < 10:
        raise ApiException(422, "VALIDATION_ERROR", "Please enter at least a short sentence about the rejection.")
    result = _build_result(
        text=cleaned[:4000], source_type="text", scheme_id=scheme_id, ocr=None, db=db, user=user,
    )
    row = _persist(db, user, "text", result)
    return _with_id(row)


async def analyse_notice(db: Session, user: User, upload: UploadFile, scheme_id: str | None = None) -> dict:
    settings = get_settings()
    max_bytes = settings.document_max_file_mb * 1024 * 1024
    data = await document_service.read_limited(upload, max_bytes)
    sniffed = document_service.sniff(data)
    if sniffed is None:
        raise ApiException(
            415, "FILE_TYPE_NOT_ALLOWED",
            "Please upload a PDF, JPG or PNG rejection notice.",
        )
    _, content_type, _ = sniffed
    if content_type.startswith("image/") and document_service.probe_image(data) is None:
        raise ApiException(422, "VALIDATION_ERROR", "This image could not be read. Upload a clearer copy.")

    # Processed in memory only: no AI-vision upload, no file saved to the vault.
    outcome = ocr_module.extract_text(data, content_type, allow_ai=False)
    ocr = {
        "status": outcome.status,
        "engine": outcome.engine,
        "detail": outcome.detail,
        "wordCount": outcome.word_count,
    }
    if outcome.status != "done" or len(outcome.text.strip()) < 10:
        result = {
            "status": "unable_to_read",
            "sourceType": "notice",
            "schemeId": scheme_id,
            "schemeTitle": (catalogue.get_scheme(scheme_id) or {}).get("shortTitle") if scheme_id else None,
            "officialUrl": (catalogue.get_scheme(scheme_id) or {}).get("officialUrl") if scheme_id else None,
            "ocr": ocr,
            "isOfficialDecision": False,
            "simulated": False,
            "confirmedReasons": [],
            "possibleCauses": [],
            "plainLanguageSummary": (
                "We could not read the rejection reason from this file. Type the exact reason shown "
                "in your notice or upload a clearer PDF/photo so we can explain it."
            ),
            "correctiveActions": [],
            "documentChecklist": None,
            "officialAssistance": rules.official_assistance(catalogue.get_scheme(scheme_id)) if scheme_id else rules.official_assistance(None),
            "notice": outcome.detail or "The file had too little readable text to analyse.",
            "disclaimer": rules.DISCLAIMER,
        }
        row = _persist(db, user, "notice", result)
        return _with_id(row)

    result = _build_result(
        text=outcome.text[:4000], source_type="notice", scheme_id=scheme_id, ocr=ocr, db=db, user=user,
    )
    row = _persist(db, user, "notice", result)
    return _with_id(row)


def list_analyses(db: Session, user: User) -> dict:
    rows = list(db.scalars(
        select(RejectionAnalysis)
        .where(RejectionAnalysis.user_id == user.id)
        .order_by(RejectionAnalysis.created_at.desc())
        .limit(20)
    ).all())
    items = []
    for row in rows:
        data = json.loads(row.result_json or "{}")
        items.append({
            "id": row.id,
            "createdAt": row.created_at.isoformat() if row.created_at else None,
            "sourceType": row.source_type,
            "status": row.status,
            "schemeId": row.scheme_id,
            "schemeTitle": data.get("schemeTitle"),
            "confirmedCount": len(data.get("confirmedReasons") or []),
            "possibleCount": len(data.get("possibleCauses") or []),
            "summary": (data.get("plainLanguageSummary") or "")[:180],
        })
    return {"items": items, "total": len(items)}


def get_owned(db: Session, user: User, analysis_id: str) -> RejectionAnalysis:
    row = db.get(RejectionAnalysis, analysis_id)
    if row is None or row.user_id != user.id:
        raise ApiException(404, "NOT_FOUND", "Analysis not found.")
    return row


def delete(db: Session, user: User, analysis_id: str) -> dict:
    row = get_owned(db, user, analysis_id)
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": analysis_id}
