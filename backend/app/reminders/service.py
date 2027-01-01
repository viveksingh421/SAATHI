"""Derive personal reminders from saved schemes, tracked applications and vault metadata.

Honesty rules:
- Deadline dates come from the curated directory and are often marked indicative;
  reminders never claim to be official government notices.
- Renewal reminders are based on scheme-directory notes, not an official renewal notice.
- Document reminders use only the user's own encrypted vault metadata (declared expiry,
  verification outcome and document checklist); no document contents are exposed here.
- Refresh is deterministic and idempotent via per-user dedupe keys.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..documents import checklist as checklist_module
from ..documents import service as document_service
from ..models import Reminder, SavedScheme, TrackedApplication, User, VaultDocument
from ..schemes import catalogue
from .preferences import get_preferences

NOTICE = (
    "Reminders are generated from your saved schemes, tracked applications and vault "
    "document metadata, not from live government portals. Indicative dates and renewal "
    "notes may change each cycle — always confirm on the official scheme portal."
)

DISCLAIMER = (
    "These are personal planning reminders only. Only the scheme authority can confirm "
    "deadlines, renewal rules or document acceptance."
)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _relevant_scheme_ids(db: Session, user: User) -> list[str]:
    saved = list(db.scalars(
        select(SavedScheme.scheme_id).where(SavedScheme.user_id == user.id)
    ).all())
    tracked = list(db.scalars(
        select(TrackedApplication.scheme_id).where(TrackedApplication.user_id == user.id)
    ).all())
    return list(dict.fromkeys(saved + tracked))[:8]


def _deadline_text(scheme: dict, days_left: int) -> tuple[str, str, str]:
    date_str = scheme["deadlineDate"]
    indicative = bool(scheme.get("deadlineIsIndicative"))
    label = "indicative deadline" if indicative else "listed deadline"
    title = f"{scheme['shortTitle']}: {label} in {days_left} day(s)"
    body = (
        f"The curated scheme directory lists an {label} of {date_str} "
        f"({days_left} day(s) away). Confirm the current cycle date on "
        f"{scheme['officialSourceLabel']} before applying."
    )
    severity = "high" if days_left <= 14 else "medium"
    return title, body, severity


def _wants_renewal(scheme: dict) -> bool:
    text = " ".join(scheme.get("benefits", []) + scheme.get("eligibility", [])).lower()
    return "renewal" in text or "renew" in text


def generate_reminders(db: Session, user: User) -> dict:
    settings = get_settings()
    today = date.today()
    deadline_window = max(1, settings.reminder_deadline_window_days)
    expiry_window = max(1, settings.reminder_document_expiry_days)

    desired: dict[str, dict] = {}
    prefs = get_preferences(db, user)
    scheme_ids = _relevant_scheme_ids(db, user)
    docs = list(db.scalars(select(VaultDocument).where(VaultDocument.user_id == user.id)))

    for scheme_id in scheme_ids if prefs["deadlines"] else []:
        scheme = catalogue.get_scheme(scheme_id)
        if scheme is None:
            continue

        deadline = scheme.get("deadlineDate")
        if deadline:
            try:
                due = date.fromisoformat(deadline)
            except ValueError:
                due = None
            if due is not None and today <= due <= today + timedelta(days=deadline_window):
                days_left = (due - today).days
                title, body, severity = _deadline_text(scheme, days_left)
                desired[f"deadline:{scheme_id}:{deadline}"] = {
                    "kind": "deadline", "scheme_id": scheme_id, "severity": severity,
                    "title": title[:200], "body": body[:600], "due_date": due,
                    "action_route": "SchemeDetail", "action_label": "View scheme", "indicative": True,
                }

        if _wants_renewal(scheme):
            desired[f"renewal:{scheme_id}"] = {
                "kind": "renewal", "scheme_id": scheme_id, "severity": "low",
                "title": f"{scheme['shortTitle']}: check annual renewal requirements",
                "body": (
                    "The scheme directory notes that benefits may require renewal or "
                    "continuing eligibility. Review the renewal conditions and keep your "
                    "documents current; this is not an official renewal notice."
                ),
                "due_date": None,
                "action_route": "SchemeDetail", "action_label": "Check renewal rules", "indicative": True,
            }

        checklist = checklist_module.build_checklist(scheme_id, docs) if prefs["documents"] else None
        if checklist is not None:
            missing = [i["required_document"] for i in checklist["items"] if i["status"] == "missing"]
            if missing:
                sample = ", ".join(missing[:3])
                more = f" and {len(missing) - 3} more" if len(missing) > 3 else ""
                desired[f"missing_document:{scheme_id}:{len(missing)}"] = {
                    "kind": "missing_document", "scheme_id": scheme_id, "severity": "medium",
                    "title": f"{scheme['shortTitle']}: {len(missing)} document(s) missing from your vault",
                    "body": (
                        f"Your vault has no match for: {sample}{more}. Check the official "
                        "document list before applying. This is a vault checklist, not an "
                        "official deficiency notice."
                    ),
                    "due_date": None,
                    "action_route": "DocumentChecker", "action_label": "Open document checker", "indicative": True,
                }

    for doc in docs if prefs["documents"] else []:
        expiry = doc.user_declared_expiry
        expired_by_status = doc.verification_status == "expired"
        if expiry is None and not expired_by_status:
            continue
        if expiry is not None and expiry > today + timedelta(days=expiry_window):
            continue
        state = "expired" if (expiry is not None and expiry < today) or expired_by_status else "expiring soon"
        due = expiry or today
        desired[f"document_expiry:{doc.id}:{due.isoformat()}"] = {
            "kind": "document_expiry", "scheme_id": None, "document_id": doc.id,
            "severity": "high" if state == "expired" else "medium",
            "title": f"“{doc.title}” is {state}",
            "body": (
                "A document in your encrypted vault is expired or nearing its declared expiry "
                "date. Check it and upload a renewed copy if required — this reminder uses only "
                "the details you provided."
            ),
            "due_date": due,
            "action_route": "DocumentDetail", "action_label": "Open document", "indicative": False,
        }

    existing = {
        row.dedupe_key: row
        for row in db.scalars(select(Reminder).where(Reminder.user_id == user.id))
    }

    created = updated = removed = 0
    for key, row in existing.items():
        if key not in desired:
            db.delete(row)
            removed += 1
    db.flush()

    for key, payload in desired.items():
        row = existing.get(key)
        if row is None:
            db.add(Reminder(user_id=user.id, dedupe_key=key, **payload))
            created += 1
            continue
        changed = False
        for field, value in payload.items():
            if getattr(row, field) != value:
                setattr(row, field, value)
                changed = True
        if changed:
            row.updated_at = _now()
            updated += 1

    db.commit()
    return {"created": created, "updated": updated, "removed": removed, "total": len(desired)}


def serialize(row: Reminder) -> dict:
    return {
        "id": row.id,
        "kind": row.kind,
        "schemeId": row.scheme_id,
        "documentId": row.document_id,
        "severity": row.severity,
        "title": row.title,
        "body": row.body,
        "dueDate": row.due_date.isoformat() if row.due_date else None,
        "actionRoute": row.action_route,
        "actionLabel": row.action_label,
        "indicative": row.indicative,
        "read": row.read_at is not None,
        "createdAt": row.created_at.isoformat() if row.created_at else None,
        "updatedAt": row.updated_at.isoformat() if row.updated_at else None,
    }


def list_reminders(db: Session, user: User) -> dict:
    rows = list(db.scalars(
        select(Reminder)
        .where(Reminder.user_id == user.id, Reminder.dismissed_at.is_(None))
        .order_by(Reminder.due_date.is_(None), Reminder.due_date, Reminder.updated_at.desc())
        .limit(50)
    ).all())
    severity_rank = {"high": 0, "medium": 1, "low": 2}
    rows.sort(key=lambda r: (severity_rank.get(r.severity, 3), r.due_date or date.max))
    return {
        "items": [serialize(r) for r in rows],
        "total": len(rows),
        "unreadCount": sum(1 for r in rows if r.read_at is None),
        "simulated": True,
        "notice": NOTICE,
        "disclaimer": DISCLAIMER,
    }


def get_owned(db: Session, user: User, reminder_id: str) -> Reminder:
    row = db.get(Reminder, reminder_id)
    if row is None or row.user_id != user.id or row.dismissed_at is not None:
        from ..errors import ApiException
        raise ApiException(404, "NOT_FOUND", "Reminder not found.")
    return row


def mark_read(db: Session, user: User, reminder_id: str) -> dict:
    row = get_owned(db, user, reminder_id)
    if row.read_at is None:
        row.read_at = _now()
        db.commit()
    return serialize(row)


def mark_all_read(db: Session, user: User) -> dict:
    rows = list(db.scalars(
        select(Reminder).where(
            Reminder.user_id == user.id,
            Reminder.dismissed_at.is_(None),
            Reminder.read_at.is_(None),
        )
    ).all())
    now = _now()
    for row in rows:
        row.read_at = now
    db.commit()
    return {"updated": len(rows)}


def dismiss(db: Session, user: User, reminder_id: str) -> dict:
    row = get_owned(db, user, reminder_id)
    row.dismissed_at = _now()
    document_service.record_event(db, user.id, None, "reminder_dismissed", f"Dismissed {row.kind} reminder")
    db.commit()
    return {"dismissed": True, "id": reminder_id}
