"""Scheme catalogue, discovery, recommendations, bookmarks and recently viewed."""

from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..errors import ApiException
from ..models import SavedScheme, SchemeView, User
from ..portfolio import service as portfolio_service
from ..portfolio.schemas import EngineProfileOut
from ..schemes import catalogue, matching

router = APIRouter(prefix="/v1", tags=["schemes"])


def _require_scheme(scheme_id: str) -> dict:
    scheme = catalogue.get_scheme(scheme_id)
    if scheme is None:
        raise ApiException(404, "NOT_FOUND", "Scheme not found.")
    return scheme


def _by_ids(scheme_ids: list[str]) -> list[dict]:
    schemes = {s["id"]: s for s in catalogue.all_schemes()}
    return [schemes[i] for i in scheme_ids if i in schemes]


def _engine_profile_for_matching(db: Session, user: User) -> EngineProfileOut:
    profile = portfolio_service.build_engine_profile(db, user)
    if profile.matching_enabled:
        portfolio_service.mark_recommendations_computed(db, user.id, profile.profile_version)
    return EngineProfileOut(
        profile_version=profile.profile_version,
        matching_enabled=profile.matching_enabled,
        information_complete=profile.information_complete,
        missing_fields=profile.missing_fields,
        recommendations_stale=False,
        facts=profile.facts,
        note=profile.note,
    )


@router.get("/schemes/categories")
def scheme_filter_options():
    return catalogue.filter_options()


@router.get("/schemes/deadlines")
def scheme_deadlines():
    return {"items": catalogue.upcoming_deadlines(date.today().isoformat())}


@router.get("/schemes/recommended")
def recommended_schemes(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return matching.recommendations(_engine_profile_for_matching(db, user))


@router.get("/schemes/saved")
def saved_schemes(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(SavedScheme.scheme_id).where(SavedScheme.user_id == user.id).order_by(SavedScheme.saved_at.desc())
    ).all()
    return {"schemeIds": list(rows), "items": _by_ids(list(rows))}


@router.get("/schemes/recent")
def recently_viewed(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(SchemeView.scheme_id).where(SchemeView.user_id == user.id).order_by(SchemeView.viewed_at.desc()).limit(12)
    ).all()
    return {"schemeIds": list(rows), "items": _by_ids(list(rows))}


@router.get("/schemes")
def list_schemes(
    q: str = "",
    category: str | None = None,
    level: str | None = None,
    state: str | None = None,
    beneficiary: str | None = None,
    education: str | None = None,
    income_cap: str = "any",
    availability: str | None = None,
    scholarships_only: bool = False,
    sort: str = "relevance",
):
    items = catalogue.query_schemes(
        q=q,
        category=category,
        level=level,
        state=state,
        beneficiary=beneficiary,
        education=education,
        income_cap=income_cap,
        availability=availability,
        scholarships_only=scholarships_only,
        sort=sort,
    )
    data = catalogue.load_catalogue()
    return {
        "items": items,
        "total": len(items),
        "compiledOn": data["compiledOn"],
        "notice": data["notice"],
    }


def _now() -> datetime:
    return datetime.now(timezone.utc)


@router.post("/schemes/{scheme_id}/save", status_code=200)
def save_scheme(scheme_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_scheme(scheme_id)
    if db.get(SavedScheme, (user.id, scheme_id)) is None:
        db.add(SavedScheme(user_id=user.id, scheme_id=scheme_id, saved_at=_now()))
        db.commit()
    return {"saved": True, "schemeId": scheme_id}


@router.delete("/schemes/{scheme_id}/save")
def unsave_scheme(scheme_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_scheme(scheme_id)
    db.execute(delete(SavedScheme).where(SavedScheme.user_id == user.id, SavedScheme.scheme_id == scheme_id))
    db.commit()
    return {"saved": False, "schemeId": scheme_id}


@router.post("/schemes/{scheme_id}/view")
def record_view(scheme_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_scheme(scheme_id)
    view = db.get(SchemeView, (user.id, scheme_id))
    if view is None:
        db.add(SchemeView(user_id=user.id, scheme_id=scheme_id, viewed_at=_now()))
    else:
        view.viewed_at = _now()
    db.commit()
    return {"viewed": True, "schemeId": scheme_id}


@router.get("/schemes/{scheme_id}")
def get_scheme(scheme_id: str):
    return _require_scheme(scheme_id)


@router.get("/payments/events")
def payment_events(user: User = Depends(get_current_user)):
    """Verified payment events appear only when authorised DBT/payment integrations are connected."""
    return {
        "events": [],
        "notice": (
            "No verified payment events are available yet. Live DBT/payment integrations are not "
            "connected. For the hackathon demo, use /v1/tracking/payments (self-reported) and "
            "/v1/payments/ledger (local simulated hash chain); both are clearly labelled."
        ),
    }
