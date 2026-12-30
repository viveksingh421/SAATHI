"""Authenticated AI assistant endpoints. Gemini credentials never leave the backend."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..deps import get_current_user
from ..errors import ApiException
from ..models import AssistantConversation, AssistantMessageRecord, User
from ..portfolio import service as portfolio_service
from ..schemes import catalogue
from . import eligibility as eligibility_engine
from . import languages, orchestrator, rag, schemas

router = APIRouter(prefix="/v1/assistant", tags=["assistant"])


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime | None) -> str:
    return dt.isoformat() if dt else ""


def _load_json(raw: str | None) -> list:
    try:
        return json.loads(raw or "[]")
    except (ValueError, TypeError):
        return []


def _conversation(db: Session, user: User, conversation_id: str | None) -> AssistantConversation | None:
    if conversation_id:
        conv = db.get(AssistantConversation, conversation_id)
        if conv is None or conv.user_id != user.id:
            raise ApiException(404, "NOT_FOUND", "Conversation not found.")
        return conv
    # Reuse the most recent conversation unless the client starts a new one explicitly.
    return db.scalars(
        select(AssistantConversation)
        .where(AssistantConversation.user_id == user.id)
        .order_by(AssistantConversation.updated_at.desc())
        .limit(1)
    ).first()


@router.get("/languages")
def get_languages():
    return {"languages": languages.language_listing(), "default": languages.DEFAULT_LANGUAGE}


@router.get("/suggestions")
def get_suggestions(language: str = "auto"):
    lang = languages.detect_language(" suggested ", language)
    return {"language": lang, "items": languages.suggestions(lang)}


@router.get("/status")
def get_status():
    settings = get_settings()
    return {
        "enabled": settings.ai_enabled,
        "geminiConfigured": settings.gemini_configured,
        "generationMode": "gemini" if settings.gemini_configured and settings.ai_enabled else "verified_local",
        "languages": languages.language_listing(),
        "glossaryTerms": len(languages.GLOSSARY),
        "corpus": rag.corpus_stats(),
        "privacyNote": "AI credentials and generation happen on the server. The mobile app never receives API keys.",
    }


@router.post("/message", response_model=schemas.ChatResponse)
def chat(payload: schemas.ChatRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    settings = get_settings()
    if not settings.ai_enabled:
        raise ApiException(503, "AI_DISABLED", "The AI assistant is temporarily unavailable.")

    conv = _conversation(db, user, payload.conversationId)
    if conv is None:
        lang = languages.detect_language(payload.message, payload.language)
        conv = AssistantConversation(id=str(uuid.uuid4()), user_id=user.id, language=lang, title=payload.message[:140])
        db.add(conv)
        db.flush()

    prior = db.scalars(
        select(AssistantMessageRecord)
        .where(AssistantMessageRecord.conversation_id == conv.id)
        .order_by(AssistantMessageRecord.created_at.asc(), AssistantMessageRecord.id.asc())
    ).all()
    history = [(m.role, m.text) for m in prior][-settings.ai_max_history_messages :]

    now = _now()
    db.add(
        AssistantMessageRecord(
            conversation_id=conv.id,
            user_id=user.id,
            role="user",
            text=payload.message,
            language=payload.language if payload.language in languages.LANGUAGES else "auto",
            sources="[]",
            agent_trace="[]",
            created_at=now,
        )
    )
    db.flush()

    result = orchestrator.run(
        db=db,
        user=user,
        query=payload.message,
        preferred_language=payload.language,
        scheme_id=payload.schemeId,
        history=history,
        include_profile=payload.includeProfile,
    )
    result["conversationId"] = conv.id
    result["createdAt"] = _iso(_now())

    db.add(
        AssistantMessageRecord(
            conversation_id=conv.id,
            user_id=user.id,
            role="assistant",
            text=result["reply"],
            language=result["language"],
            sources=json.dumps(result["sources"], ensure_ascii=False)[:12000],
            agent_trace=json.dumps(result["agentTrace"], ensure_ascii=False)[:6000],
            verification_status=result["verificationStatus"],
            created_at=_now(),
        )
    )
    conv.language = result["language"]
    conv.updated_at = _now()
    db.commit()
    return schemas.ChatResponse.model_validate(result)


@router.get("/history", response_model=schemas.HistoryResponse)
def get_history(
    conversationId: str | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    convs = db.scalars(
        select(AssistantConversation)
        .where(AssistantConversation.user_id == user.id)
        .order_by(AssistantConversation.updated_at.desc())
        .limit(30)
    ).all()
    selected = _conversation(db, user, conversationId)
    if selected is None and convs:
        selected = convs[0]
    msgs = (
        db.scalars(
            select(AssistantMessageRecord)
            .where(AssistantMessageRecord.conversation_id == selected.id)
            .order_by(AssistantMessageRecord.created_at.asc(), AssistantMessageRecord.id.asc())
            .limit(get_settings().ai_max_history_messages)
        ).all()
        if selected
        else []
    )
    return schemas.HistoryResponse(
        conversations=[
            schemas.ConversationSummary(
                id=c.id,
                language=c.language,
                title=c.title,
                createdAt=_iso(c.created_at),
                updatedAt=_iso(c.updated_at),
            )
            for c in convs
        ],
        messages=[
            schemas.HistoryMessage(
                id=m.id,
                conversationId=m.conversation_id,
                role=m.role,
                text=m.text,
                language=m.language,
                sources=_load_json(m.sources),
                agentTrace=_load_json(m.agent_trace),
                verificationStatus=m.verification_status,
                createdAt=_iso(m.created_at),
            )
            for m in msgs
        ],
    )


@router.delete("/history")
def clear_history(
    conversationId: str | None = None,
    language: str = "auto",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lang = languages.detect_language(" cleared ", language)
    if conversationId:
        _conversation(db, user, conversationId)
        db.execute(delete(AssistantConversation).where(
            AssistantConversation.id == conversationId, AssistantConversation.user_id == user.id
        ))
    else:
        db.execute(delete(AssistantConversation).where(AssistantConversation.user_id == user.id))
    db.commit()
    return {"cleared": True, "message": languages.ui("cleared", lang)}


def _eligibility_response(scheme_id: str, preferred_language: str, user: User, db: Session) -> dict:
    scheme = catalogue.get_scheme(scheme_id)
    if scheme is None:
        raise ApiException(404, "NOT_FOUND", "Scheme not found.")
    profile = portfolio_service.build_engine_profile(db, user)
    # Language of the request when explicit; otherwise default to English for structured checks.
    lang = preferred_language if preferred_language in languages.LANGUAGES else "en"
    result = eligibility_engine.evaluate(scheme_id, profile, lang)
    if result is None:
        raise ApiException(404, "NOT_FOUND", "Scheme not found.")
    return {"language": lang, "eligibility": result, "scheme": scheme}


@router.post("/eligibility/check", response_model=schemas.EligibilityCheckResponse)
def check_eligibility(payload: schemas.EligibilityCheckRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _eligibility_response(payload.schemeId, payload.language, user, db)


@router.get("/eligibility/{scheme_id}", response_model=schemas.EligibilityCheckResponse)
def check_eligibility_get(scheme_id: str, language: str = "en", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _eligibility_response(scheme_id, language, user, db)
