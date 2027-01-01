"""Explainable impact detection for the sample scheme-change feed.

Personalisation uses ONLY the consented portfolio engine profile (`scheme_matching`
consent) and the user's own vault rows. Every explanation is indicative: it compares
the sample "before → after" rules with saved facts, and never claims an official
eligibility decision or a live government notification.
"""

from __future__ import annotations

import json
from datetime import date, datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..documents import constants as doc_constants
from ..documents.checklist import classify_required
from ..errors import ApiException
from ..models import SavedScheme, SchemeChangeNotification, SchemeView, User, VaultDocument
from ..portfolio import service as portfolio_service
from ..portfolio.schemas import EngineFacts, EngineProfileOut
from ..schemes import matching
from ..schemes.catalogue import get_scheme
from .sample_updates import DISCLAIMER as CHANGE_DISCLAIMER
from .sample_updates import SIMULATED_NOTICE, all_updates, get_update

SEVERITY_WEIGHT = {"low": 1, "medium": 2, "high": 3}
WEIGHT_SEVERITY = {3: "high", 2: "medium", 1: "low"}
INTEREST_SCORE_THRESHOLD = 55  # "Good match" or above on the indicative 15–98 scale


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _inr(amount: int) -> str:
    """Indian digit grouping, matching the mobile app's `formatINR` (₹2,20,000)."""
    digits = str(abs(int(amount)))
    if len(digits) > 3:
        groups = []
        rest = digits[:-3]
        while len(rest) > 2:
            groups.append(rest[-2:])
            rest = rest[:-2]
        groups.append(rest)
        digits = ",".join(reversed(groups)) + "," + digits[-3:]
    return ("-" if amount < 0 else "") + f"₹{digits}"


def _human_date(iso_day: str) -> str:
    try:
        parsed = date.fromisoformat(iso_day)
        return f"{parsed.day} {parsed:%b %Y}"
    except ValueError:
        return iso_day


def _severity_for(weight: int) -> str:
    return WEIGHT_SEVERITY.get(max(1, min(3, weight)), "low")


def _days_until(iso_day: str) -> int | None:
    try:
        return (date.fromisoformat(iso_day) - date.today()).days
    except ValueError:
        return None


def _vault_context(db: Session, user_id: str) -> tuple[dict[str, list[VaultDocument]], list[str]]:
    docs = list(db.scalars(select(VaultDocument).where(VaultDocument.user_id == user_id)))
    by_category: dict[str, list[VaultDocument]] = {}
    for doc in docs:
        by_category.setdefault(doc.category, []).append(doc)
    return by_category, sorted(by_category)


def _rule_reasons(
    rule: dict,
    facts: EngineFacts | None,
    docs_by_category: dict[str, list[VaultDocument]],
) -> list[tuple[int, str]]:
    """Return (severity_weight, explanation) pairs for one structured impact rule."""
    kind = rule.get("type")
    reasons: list[tuple[int, str]] = []

    if kind == "income_cap_lowered":
        old_cap = int(rule["oldCapInr"])
        new_cap = int(rule["newCapInr"])
        income = facts.annual_family_income if facts else None
        if income is None:
            reasons.append((
                2,
                f"Add your annual family income in My Portfolio to see whether the new "
                f"{_inr(new_cap)} limit affects you (previously {_inr(old_cap)}).",
            ))
        elif income > new_cap and income <= old_cap:
            reasons.append((
                3,
                f"Your recorded annual family income ({_inr(income)}) was within the old "
                f"{_inr(old_cap)} limit but is above the proposed {_inr(new_cap)} limit.",
            ))
        elif income > old_cap:
            reasons.append((
                1,
                f"Your recorded annual family income ({_inr(income)}) was already above the "
                f"old {_inr(old_cap)} limit; the proposed {_inr(new_cap)} limit is stricter.",
            ))
        else:
            reasons.append((
                1,
                f"Your recorded annual family income ({_inr(income)}) is below both the old "
                f"{_inr(old_cap)} and proposed {_inr(new_cap)} limits.",
            ))

    elif kind == "marks_threshold_raised":
        threshold = float(rule["newMinPercent"])
        score = facts.previous_score_percent if facts else None
        if score is None:
            reasons.append((2, f"Add your previous exam percentage to compare with the new {threshold:g}% minimum."))
        elif score < threshold:
            reasons.append((3, f"Your recorded previous exam score ({score:g}%) is below the proposed {threshold:g}% minimum."))
        else:
            reasons.append((1, f"Your recorded previous exam score ({score:g}%) meets the proposed {threshold:g}% minimum."))

    elif kind == "document_added":
        label = str(rule.get("document", "a new document"))
        category = str(rule.get("category") or classify_required(label)[0])
        if category == "other":
            reasons.append((2, f"The sample rule adds “{label}”. Check your documents manually — it has no automatic vault category."))
        else:
            cat_label = doc_constants.CATEGORIES.get(category, {}).get("label", category)
            candidates = docs_by_category.get(category) or []
            if not candidates:
                reasons.append((2, f"Your vault has no {cat_label} yet; “{label}” may be needed before applying."))
            else:
                best = min(candidates, key=lambda d: (
                    {"verified": 0, "needs_attention": 1, "unable_to_verify": 2, "expired": 3}
                    .get(d.verification_status, 9),
                    d.title.lower(),
                ))
                if best.verification_status in (doc_constants.STATUS_EXPIRED, doc_constants.STATUS_NEEDS_ATTENTION):
                    reasons.append((
                        3,
                        f"Your “{best.title}” in the vault is flagged {doc_constants.STATUS_LABELS.get(best.verification_status)}; "
                        f"review it against “{label}” before applying.",
                    ))
                elif best.verification_status == doc_constants.STATUS_UNABLE:
                    reasons.append((2, f"Your “{best.title}” could not be read automatically — check whether it satisfies “{label}”."))
                else:
                    reasons.append((1, f"You have “{best.title}” in your vault, but check that it meets the updated wording “{label}”."))

    elif kind in ("deadline_added", "deadline_advanced"):
        iso_day = str(rule.get("date", ""))
        label = _human_date(iso_day)
        days = _days_until(iso_day)
        if days is None:
            reasons.append((2, f"An updated indicative deadline ({label}) was added; confirm it on the official portal."))
        elif days < 0:
            reasons.append((1, f"The sample indicative deadline ({label}) has already passed; check the official portal for the next cycle."))
        elif days <= 14:
            reasons.append((3, f"The sample indicative deadline is {label} — only {days} days away."))
        else:
            reasons.append((2, f"An indicative closing date of {label} ({days} days away) was added."))

    elif kind == "benefit_changed":
        reasons.append((
            2,
            f"The stated benefit changed from “{rule.get('before', 'the previous amount')}” "
            f"to “{rule.get('after', 'the new amount')}”. Confirm the current amount on the official portal.",
        ))

    return reasons


def _interest_signals(
    db: Session,
    user: User,
    scheme_id: str,
    profile: EngineProfileOut,
) -> tuple[bool, list[str], dict | None]:
    """Decide whether the user is likely to care about this scheme, using only consented data."""
    signals: list[str] = []
    saved = db.get(SavedScheme, (user.id, scheme_id)) is not None
    viewed = db.get(SchemeView, (user.id, scheme_id)) is not None
    if saved:
        signals.append("You saved this scheme in your account.")
    if viewed:
        signals.append("You recently viewed this scheme.")

    scored = matching.score_scheme(get_scheme(scheme_id), profile) if profile.matching_enabled else None
    if scored and scored["score"] >= INTEREST_SCORE_THRESHOLD:
        signals.append(f"Your portfolio is a {scored['label'].lower()} ({scored['score']}%) for this scheme's current rules.")
    elif not profile.matching_enabled:
        pass  # no personalised signal without consent
    elif profile.facts is None or not profile.information_complete:
        signals.append("Some portfolio details are still missing, so this impact is preliminary.")

    return (bool(signals), signals, scored)


def evaluate_update(
    update: dict,
    profile: EngineProfileOut,
    interested: bool,
    interest_reasons: list[str],
    docs_by_category: dict[str, list[VaultDocument]],
) -> dict | None:
    """Return an impact explanation, or None when this update is not relevant to the user."""
    if not interested:
        return None

    reasons = list(interest_reasons)
    weight = 1
    for rule in update.get("impactRules") or []:
        for rule_weight, reason in _rule_reasons(rule, profile.facts, docs_by_category):
            weight = max(weight, rule_weight)
            if reason not in reasons:
                reasons.append(reason)

    # Without matching consent (or with an empty portfolio), never claim a high personal impact.
    if profile.facts is None or not profile.matching_enabled:
        weight = min(weight, 2)
    elif not profile.information_complete:
        weight = min(weight, 2)

    scheme = get_scheme(update["schemeId"]) or {}
    return {
        "updateId": update["id"],
        "schemeId": update["schemeId"],
        "schemeTitle": scheme.get("shortTitle") or scheme.get("title") or update["schemeId"],
        "title": update["title"],
        "summary": update["summary"],
        "severity": _severity_for(weight),
        "affected": True,
        "changeTypes": update["changeTypes"],
        "changes": update["changes"],
        "reasons": reasons[:6],
        "nextAction": update["suggestedNextAction"],
        "officialSourceLabel": scheme.get("officialSourceLabel") or update["sourceLabel"],
        "officialUrl": scheme.get("officialUrl") or update["sourceUrl"],
        "sourceLabel": update["sourceLabel"],
        "sourceUrl": update["sourceUrl"],
        "officialHelp": update["officialHelp"],
        "lastVerified": update["lastVerified"],
        "publishedAt": update["publishedAt"],
        "effectiveDate": update["effectiveDate"],
        "simulated": True,
        "verificationStatus": "sample",
        "disclaimer": CHANGE_DISCLAIMER,
    }


def _serialize(row: SchemeChangeNotification, update: dict, scheme_title: str) -> dict:
    return {
        "id": row.id,
        "updateId": row.update_id,
        "schemeId": row.scheme_id,
        "schemeTitle": scheme_title,
        "title": update["title"],
        "summary": update["summary"],
        "severity": row.severity,
        "status": row.status,
        "affected": True,
        "changeTypes": update["changeTypes"],
        "changes": update["changes"],
        "reasons": json.loads(row.reasons_json or "[]"),
        "nextAction": row.next_action,
        "officialSourceLabel": (get_scheme(row.scheme_id) or {}).get("officialSourceLabel") or update["sourceLabel"],
        "officialUrl": (get_scheme(row.scheme_id) or {}).get("officialUrl") or update["sourceUrl"],
        "sourceLabel": update["sourceLabel"],
        "sourceUrl": update["sourceUrl"],
        "officialHelp": update["officialHelp"],
        "lastVerified": update["lastVerified"],
        "publishedAt": update["publishedAt"],
        "effectiveDate": update["effectiveDate"],
        "simulated": True,
        "verificationStatus": "sample",
        "createdAt": row.created_at.isoformat() if row.created_at else None,
        "readAt": row.read_at.isoformat() if row.read_at else None,
        "disclaimer": CHANGE_DISCLAIMER,
    }


def refresh_user_notifications(db: Session, user: User) -> bool:
    """Recompute this user's persisted change alerts. Returns True when any alert was created/updated.

    Users without `scheme_matching` consent are skipped entirely — no profile data is read.
    Read/dismiss state is preserved across refreshes.
    """
    profile = portfolio_service.build_engine_profile(db, user)
    if not profile.matching_enabled:
        return False

    from ..reminders.preferences import get_preferences
    prefs = get_preferences(db, user)
    if not prefs["scheme_updates"]:
        rows = list(db.scalars(
            select(SchemeChangeNotification).where(SchemeChangeNotification.user_id == user.id)
        ).all())
        for row in rows:
            db.delete(row)
        if rows:
            db.commit()
        return False

    docs_by_category, _ = _vault_context(db, user.id)
    existing = {
        row.update_id: row
        for row in db.scalars(
            select(SchemeChangeNotification).where(SchemeChangeNotification.user_id == user.id)
        ).all()
    }

    created_or_changed = False
    for update in all_updates():
        if not prefs["eligibility"] and update.get("changeTypes") == ["eligibility"]:
            row = existing.get(update["id"])
            if row is not None:
                db.delete(row)
                created_or_changed = True
            continue
        interested, signals, _ = _interest_signals(db, user, update["schemeId"], profile)
        impact = evaluate_update(update, profile, interested, signals, docs_by_category)
        row = existing.get(update["id"])
        if impact is None:
            if row is not None:
                db.delete(row)
                created_or_changed = True
            continue
        if row is None:
            row = SchemeChangeNotification(
                user_id=user.id,
                update_id=impact["updateId"],
                scheme_id=impact["schemeId"],
                severity=impact["severity"],
                status="unread",
                reasons_json=json.dumps(impact["reasons"], ensure_ascii=False),
                next_action=impact["nextAction"],
            )
            db.add(row)
            created_or_changed = True
        else:
            payload = json.dumps(impact["reasons"], ensure_ascii=False)
            if (row.severity, row.reasons_json, row.next_action) != (
                impact["severity"], payload, impact["nextAction"]
            ):
                row.severity = impact["severity"]
                row.reasons_json = payload
                row.next_action = impact["nextAction"]
                row.updated_at = _now()
                created_or_changed = True

    if created_or_changed:
        db.commit()
    return created_or_changed


def impact_response(db: Session, user: User) -> dict:
    """Personalised alerts for one user, ordered high → medium → low, newest first."""
    profile = portfolio_service.build_engine_profile(db, user)
    if not profile.matching_enabled:
        return {
            "matchingEnabled": False,
            "informationComplete": False,
            "unreadCount": 0,
            "highCount": 0,
            "items": [],
            "notice": (
                "Enable 'Use my profile to find schemes' in Portfolio consent to see which "
                "scheme changes affect you. Sample updates are still listed below."
            ),
            "simulated": True,
            "noticeBanner": SIMULATED_NOTICE,
            "disclaimer": CHANGE_DISCLAIMER,
        }

    refresh_user_notifications(db, user)
    rows = db.scalars(
        select(SchemeChangeNotification)
        .where(SchemeChangeNotification.user_id == user.id)
        .order_by(SchemeChangeNotification.created_at.desc())
    ).all()
    items = []
    for row in rows:
        update = get_update(row.update_id)
        if update is None:
            continue
        items.append(_serialize(row, update, (get_scheme(row.scheme_id) or {}).get("shortTitle", "")))
    # Severity high→low, then most recently published first.
    items.sort(key=lambda i: (-SEVERITY_WEIGHT.get(i["severity"], 1), -int(i["publishedAt"].replace("-", ""))))

    unread = [i for i in items if i["status"] == "unread"]
    return {
        "matchingEnabled": True,
        "informationComplete": profile.information_complete,
        "unreadCount": len(unread),
        "highCount": len([i for i in unread if i["severity"] == "high"]),
        "items": items,
        "notice": None if profile.information_complete else (
            "Some portfolio details are missing — impact explanations are preliminary, not eligibility decisions."
        ),
        "simulated": True,
            "noticeBanner": SIMULATED_NOTICE,
            "disclaimer": CHANGE_DISCLAIMER,
        }


def mark_read(db: Session, user: User, notification_id: str) -> dict:
    row = db.get(SchemeChangeNotification, notification_id)
    if row is None or row.user_id != user.id:
        raise ApiException(404, "NOT_FOUND", "Notification not found.")
    if row.status != "read":
        row.status = "read"
        row.read_at = _now()
        row.updated_at = _now()
        db.commit()
    return {"id": row.id, "status": row.status}


def mark_all_read(db: Session, user: User) -> dict:
    rows = db.scalars(
        select(SchemeChangeNotification).where(
            SchemeChangeNotification.user_id == user.id,
            SchemeChangeNotification.status == "unread",
        )
    ).all()
    now = _now()
    for row in rows:
        row.status = "read"
        row.read_at = now
        row.updated_at = now
    if rows:
        db.commit()
    return {"updated": len(rows)}


def dismiss(db: Session, user: User, notification_id: str) -> dict:
    row = db.get(SchemeChangeNotification, notification_id)
    if row is None or row.user_id != user.id:
        raise ApiException(404, "NOT_FOUND", "Notification not found.")
    if row.status != "dismissed":
        row.status = "dismissed"
        row.updated_at = _now()
        db.commit()
    return {"id": row.id, "status": row.status}
