"""Portfolio business rules: consent gating, change tracking, completion and the engine profile.

Privacy rules enforced here (not in the routes):
- Nothing is stored before `portfolio_storage` consent is granted.
- Sensitive fields need `sensitive_data` consent; withdrawing it deletes them.
- Withdrawing `portfolio_storage` deletes all portfolio data (the account itself is kept).
- Scheme matching needs `scheme_matching` consent; without it the engine receives no facts.
- Completion counts only required facts. Missing facts never produce an eligibility answer.
"""

import json
from datetime import date, datetime, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..errors import ApiException
from ..models import ConsentRecord, FamilyMember, Portfolio, ProfileChange, User
from .constants import (
    CONSENT_TEXT,
    FIELD_LABELS,
    NON_MATCHING_FIELDS,
    POLICY_VERSION,
    PORTFOLIO_FIELDS,
    PURPOSE_MATCHING,
    PURPOSE_SENSITIVE,
    PURPOSE_STORAGE,
    SECTIONS,
    SENSITIVE_FIELDS,
    applicable_required_fields,
)
from .schemas import (
    Completion,
    ConsentOut,
    EngineFacts,
    EngineProfileOut,
    FamilyMemberOut,
    MissingField,
    PortfolioOut,
    ProfileStatus,
    SectionProgress,
)

ENGINE_NOTE = (
    "Scheme eligibility is not inferred from this profile. Evaluate each scheme only against complete facts; "
    "when facts are missing, report 'insufficient information'."
)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _age(dob: date | None) -> int | None:
    if dob is None:
        return None
    today = date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


# ---------- storage access ----------

def get_or_create_portfolio(db: Session, user: User) -> Portfolio:
    portfolio = db.get(Portfolio, user.id)
    if portfolio is None:
        portfolio = Portfolio(user_id=user.id)
        db.add(portfolio)
        db.flush()
    return portfolio


def current_consents(db: Session, user_id: str) -> dict[str, ConsentRecord | None]:
    latest: dict[str, ConsentRecord | None] = {p: None for p in CONSENT_TEXT}
    rows = db.scalars(
        select(ConsentRecord).where(ConsentRecord.user_id == user_id).order_by(ConsentRecord.id)
    ).all()
    for row in rows:
        # Other modules (e.g. the document vault) log their own consent purposes
        # in the same table; the portfolio view only reports its own purposes.
        if row.purpose in latest:
            latest[row.purpose] = row
    return latest


def has_consent(db: Session, user_id: str, purpose: str) -> bool:
    record = current_consents(db, user_id).get(purpose)
    return bool(record and record.granted)


def require_consent(db: Session, user_id: str, purpose: str) -> None:
    if not has_consent(db, user_id, purpose):
        raise ApiException(
            403,
            "CONSENT_REQUIRED",
            f"Please agree to '{CONSENT_TEXT[purpose]['title']}' before saving this information.",
            details={"purpose": purpose},
        )


def _family(db: Session, user_id: str) -> list[FamilyMember]:
    return list(db.scalars(select(FamilyMember).where(FamilyMember.user_id == user_id).order_by(FamilyMember.id)))


# ---------- change tracking ----------

def _snapshot(db: Session, user: User, portfolio: Portfolio) -> dict:
    data: dict = {"full_name": user.full_name, "state": user.state, "district": user.district}
    for name in PORTFOLIO_FIELDS:
        value = getattr(portfolio, name)
        data[name] = value.isoformat() if isinstance(value, date) else value
    data["family_members"] = [
        f"{m.relation}|{m.age}|{int(m.is_dependent)}" for m in _family(db, user.id)
    ]
    return data


def _record_changes(db: Session, user: User, portfolio: Portfolio, before: dict, after: dict) -> None:
    changed = sorted(k for k in set(before) | set(after) if before.get(k) != after.get(k))
    if not changed:
        return
    affects = any(k not in NON_MATCHING_FIELDS for k in changed)
    if affects:
        # A matching-relevant change means existing recommendations must be recalculated.
        portfolio.profile_version += 1
    db.add(
        ProfileChange(
            user_id=user.id,
            fields=json.dumps(changed)[:600],
            affects_matching=affects,
            profile_version=portfolio.profile_version,
        )
    )


def _apply(
    db: Session,
    user: User,
    *,
    portfolio_values: dict | None = None,
    user_values: dict | None = None,
    members: list[dict] | None = None,
) -> PortfolioOut:
    """Applies one section update with consent checks and change tracking, then returns the new view."""
    values = portfolio_values or {}
    if any(values.get(f) is not None for f in SENSITIVE_FIELDS):
        require_consent(db, user.id, PURPOSE_SENSITIVE)
    require_consent(db, user.id, PURPOSE_STORAGE)

    portfolio = get_or_create_portfolio(db, user)
    before = _snapshot(db, user, portfolio)

    for name, value in values.items():
        setattr(portfolio, name, value)
    for name, value in (user_values or {}).items():
        setattr(user, name, value)
    if members is not None:
        db.execute(delete(FamilyMember).where(FamilyMember.user_id == user.id))
        for m in members:
            db.add(FamilyMember(user_id=user.id, relation=m["relation"], age=m.get("age"), is_dependent=m.get("is_dependent", True)))
    db.flush()

    after = _snapshot(db, user, portfolio)
    _record_changes(db, user, portfolio, before, after)
    db.commit()
    return build_view(db, user)


def apply_personal(db: Session, user: User, data: dict) -> PortfolioOut:
    user_keys = {"full_name", "state", "district"}
    portfolio_values = {k: v for k, v in data.items() if k not in user_keys}
    user_values = {k: v for k, v in data.items() if k in user_keys}
    return _apply(db, user, portfolio_values=portfolio_values, user_values=user_values)


def apply_section(db: Session, user: User, data: dict) -> PortfolioOut:
    return _apply(db, user, portfolio_values=data)


def apply_family(db: Session, user: User, data: dict) -> PortfolioOut:
    members = data.pop("members", None)
    return _apply(db, user, portfolio_values=data, members=members)


# ---------- consent management ----------

def set_consent(db: Session, user: User, purpose: str, granted: bool) -> PortfolioOut:
    current = current_consents(db, user.id)[purpose]
    if current is not None and current.granted == granted:
        return build_view(db, user)  # idempotent: no new log entry

    if granted and purpose in (PURPOSE_MATCHING, PURPOSE_SENSITIVE):
        require_consent(db, user.id, PURPOSE_STORAGE)

    portfolio = get_or_create_portfolio(db, user)
    before = _snapshot(db, user, portfolio)

    if not granted and purpose == PURPOSE_STORAGE:
        # Withdrawing storage deletes the portfolio and turns off dependent consents.
        for other in (PURPOSE_MATCHING, PURPOSE_SENSITIVE):
            if has_consent(db, user.id, other):
                db.add(ConsentRecord(user_id=user.id, purpose=other, granted=False, policy_version=POLICY_VERSION))
        _wipe_portfolio_data(db, user, portfolio, sensitive_only=False)
    elif not granted and purpose == PURPOSE_SENSITIVE:
        _wipe_portfolio_data(db, user, portfolio, sensitive_only=True)

    db.add(ConsentRecord(user_id=user.id, purpose=purpose, granted=granted, policy_version=POLICY_VERSION))
    db.flush()
    after = _snapshot(db, user, portfolio)
    if purpose == PURPOSE_MATCHING:
        # Turning matching on or off changes what the engine may use, so recalculate.
        portfolio.profile_version += 1
        db.add(ProfileChange(user_id=user.id, fields=json.dumps([f"consent:{purpose}"]), affects_matching=True, profile_version=portfolio.profile_version))
    _record_changes(db, user, portfolio, before, after)
    db.commit()
    return build_view(db, user)


def _wipe_portfolio_data(db: Session, user: User, portfolio: Portfolio, *, sensitive_only: bool) -> None:
    fields = SENSITIVE_FIELDS if sensitive_only else PORTFOLIO_FIELDS
    for name in fields:
        setattr(portfolio, name, None)
    if not sensitive_only:
        db.execute(delete(FamilyMember).where(FamilyMember.user_id == user.id))


def delete_all(db: Session, user: User) -> PortfolioOut:
    """Deletes every portfolio detail, family record, and change history, and withdraws all consents.

    The account (name, mobile, email, state, district) is kept; it is needed for sign-in.
    Consent withdrawals are kept as a short audit record.
    """
    portfolio = get_or_create_portfolio(db, user)
    _wipe_portfolio_data(db, user, portfolio, sensitive_only=False)
    db.execute(delete(ProfileChange).where(ProfileChange.user_id == user.id))
    for purpose, record in current_consents(db, user.id).items():
        if record is not None and record.granted:
            db.add(ConsentRecord(user_id=user.id, purpose=purpose, granted=False, policy_version=POLICY_VERSION))
    portfolio.profile_version += 1
    db.commit()
    return build_view(db, user)


# ---------- recommendation tracking (for the matching engine) ----------

def mark_recommendations_computed(db: Session, user_id: str, profile_version: int) -> None:
    """Called by the matching engine after it has scored the profile at `profile_version`."""
    portfolio = db.get(Portfolio, user_id)
    if portfolio is None:
        return
    portfolio.recommendations_version = max(portfolio.recommendations_version, profile_version)
    db.commit()


def recommendations_stale(portfolio: Portfolio) -> bool:
    return portfolio.recommendations_version < portfolio.profile_version


# ---------- completion ----------

def compute_completion(user: User, portfolio: Portfolio) -> Completion:
    values = {"date_of_birth": portfolio.date_of_birth, "state": user.state, "district": user.district}
    for name in PORTFOLIO_FIELDS:
        values.setdefault(name, getattr(portfolio, name))

    required = applicable_required_fields(portfolio.education_level)
    missing: list[MissingField] = []
    filled = 0
    per_section: dict[str, list[int]] = {}
    for name in required:
        section, label = FIELD_LABELS[name]
        ok = values.get(name) not in (None, "")
        per_section.setdefault(section, []).append(int(ok))
        if ok:
            filled += 1
        else:
            missing.append(MissingField(field=name, label=label, section=section))

    sections: list[SectionProgress] = []
    for key, label in SECTIONS.items():
        marks = per_section.get(key)
        if marks:
            sections.append(SectionProgress(key=key, label=label, percent=round(100 * sum(marks) / len(marks)), optional=False))
        else:
            sections.append(SectionProgress(key=key, label=label, percent=None, optional=True))

    total = len(required)
    return Completion(
        percent=round(100 * filled / total) if total else 100,
        required_total=total,
        required_filled=filled,
        sections=sections,
        missing=missing,
    )


# ---------- views ----------

def _consent_out(db: Session, user_id: str) -> list[ConsentOut]:
    out = []
    for purpose, record in current_consents(db, user_id).items():
        text = CONSENT_TEXT[purpose]
        out.append(
            ConsentOut(
                purpose=purpose,
                title=text["title"],
                description=text["description"],
                granted=bool(record and record.granted),
                updated_at=record.created_at if record else None,
                policy_version=POLICY_VERSION,
            )
        )
    return out


def _status(db: Session, portfolio: Portfolio) -> ProfileStatus:
    last = db.scalars(
        select(ProfileChange).where(ProfileChange.user_id == portfolio.user_id).order_by(ProfileChange.id.desc()).limit(1)
    ).first()
    return ProfileStatus(
        profile_version=portfolio.profile_version,
        recommendations_stale=recommendations_stale(portfolio),
        matching_enabled=has_consent(db, portfolio.user_id, PURPOSE_STORAGE) and has_consent(db, portfolio.user_id, PURPOSE_MATCHING),
        last_change_fields=json.loads(last.fields) if last and last.fields.startswith("[") else [],
        last_change_affects_matching=last.affects_matching if last else None,
    )


def build_view(db: Session, user: User) -> PortfolioOut:
    portfolio = get_or_create_portfolio(db, user)
    db.commit()
    sensitive_ok = has_consent(db, user.id, PURPOSE_SENSITIVE)
    members = _family(db, user.id)
    return PortfolioOut(
        personal={
            "full_name": user.full_name,
            "email": user.email,
            "mobile": user.mobile,
            "date_of_birth": portfolio.date_of_birth,
            "gender": portfolio.gender,
            "state": user.state,
            "district": user.district,
            "address": portfolio.address,
        },
        education={
            "education_level": portfolio.education_level,
            "course": portfolio.course,
            "institution": portfolio.institution,
            "university_board": portfolio.university_board,
            "academic_year": portfolio.academic_year,
            "previous_exam": portfolio.previous_exam,
            "previous_score_percent": portfolio.previous_score_percent,
            "admission_year": portfolio.admission_year,
        },
        financial={
            "annual_family_income": portfolio.annual_family_income,
            "income_certificate_status": portfolio.income_certificate_status,
            "income_category": portfolio.income_category,
        },
        family={
            "parents_occupation": portfolio.parents_occupation,
            "other_dependents_count": portfolio.other_dependents_count,
            "members": [FamilyMemberOut(id=m.id, relation=m.relation, age=m.age, is_dependent=m.is_dependent) for m in members],
        },
        additional={
            "category": portfolio.category if sensitive_ok else None,
            "occupation": portfolio.occupation if sensitive_ok else None,
            "disability_status": portfolio.disability_status if sensitive_ok else None,
            "disability_type": portfolio.disability_type if sensitive_ok else None,
            "special_beneficiary": portfolio.special_beneficiary if sensitive_ok else None,
        },
        additional_locked=not sensitive_ok,
        consents=_consent_out(db, user.id),
        completion=compute_completion(user, portfolio),
        status=_status(db, portfolio),
    )


def build_engine_profile(db: Session, user: User) -> EngineProfileOut:
    portfolio = get_or_create_portfolio(db, user)
    db.commit()
    completion = compute_completion(user, portfolio)
    matching = has_consent(db, user.id, PURPOSE_STORAGE) and has_consent(db, user.id, PURPOSE_MATCHING)
    sensitive_ok = has_consent(db, user.id, PURPOSE_SENSITIVE)
    facts = None
    if matching:
        facts = EngineFacts(
            age_years=_age(portfolio.date_of_birth),
            gender=portfolio.gender,
            state=user.state,
            district=user.district,
            education_level=portfolio.education_level,
            course=portfolio.course,
            academic_year=portfolio.academic_year,
            previous_score_percent=portfolio.previous_score_percent,
            admission_year=portfolio.admission_year,
            annual_family_income=portfolio.annual_family_income,
            income_certificate_status=portfolio.income_certificate_status,
            income_category=portfolio.income_category,
            other_dependents_count=portfolio.other_dependents_count,
            family_members=[
                FamilyMemberOut(id=m.id, relation=m.relation, age=m.age, is_dependent=m.is_dependent)
                for m in _family(db, user.id)
            ],
            category=portfolio.category if sensitive_ok else None,
            disability_status=portfolio.disability_status if sensitive_ok else None,
            special_beneficiary=portfolio.special_beneficiary if sensitive_ok else None,
            occupation=portfolio.occupation if sensitive_ok else None,
        )
    return EngineProfileOut(
        profile_version=portfolio.profile_version,
        matching_enabled=matching,
        information_complete=matching and not completion.missing,
        missing_fields=completion.missing if matching else [],
        recommendations_stale=recommendations_stale(portfolio),
        facts=facts,
        note=ENGINE_NOTE,
    )
