"""Owner-scoped simulated application and payment tracking.

Every record is citizen-entered and clearly labelled `simulated: True`. No live government
portal, DBT feed or bank transaction is queried or claimed.
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..documents import service as document_service
from ..errors import ApiException
from ..models import TrackedApplication, TrackedPayment, User
from ..reminders import service as reminder_service
from ..schemes import catalogue
from .schemas import FORBIDDEN_SECRET_WORDS, ApplicationCreateIn, ApplicationPatchIn, PaymentCreateIn

STAGE_LABELS = {
    "submitted": "Submitted",
    "under_review": "Under review",
    "documents_required": "Documents required",
    "payment_processing": "Payment processing",
    "approved": "Approved",
    "payment_completed": "Payment completed",
    "rejected": "Rejected",
}
STAGE_PROGRESS = {
    "submitted": 15,
    "under_review": 40,
    "documents_required": 55,
    "payment_processing": 80,
    "approved": 90,
    "payment_completed": 100,
    "rejected": 100,
}

NOTICE = (
    "SIMULATED DEMO TRACKER: these records are entered by you, not fetched from a government "
    "portal or bank. Only the scheme authority can confirm the official status of an application "
    "or payment."
)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _require_scheme(scheme_id: str) -> dict:
    scheme = catalogue.get_scheme(scheme_id)
    if scheme is None:
        raise ApiException(404, "SCHEME_NOT_FOUND", "Scheme not found.")
    return scheme


def _check_no_secrets(*values: str | None) -> None:
    for value in values:
        low = (value or "").lower()
        if any(word in low for word in FORBIDDEN_SECRET_WORDS):
            raise ApiException(
                422, "VALIDATION_ERROR",
                "Please remove OTPs, passwords, banking PINs or Aadhaar numbers. Scheme Saathi never needs them.",
            )


def _trace_for_stage(stage: str) -> list[dict]:
    order = ["submitted", "under_review", "documents_required", "payment_processing", "approved", "payment_completed"]
    if stage == "rejected":
        return [
            {"key": "submitted", "label": STAGE_LABELS["submitted"], "completed": True},
            {"key": "review", "label": "Authority review", "completed": True},
            {"key": "rejected", "label": "Rejected", "completed": True},
        ]
    try:
        idx = order.index(stage)
    except ValueError:
        idx = 0
    labels = {
        "submitted": "Submitted",
        "under_review": "Under review",
        "documents_required": "Documents required",
        "payment_processing": "Payment processing",
        "approved": "Approved",
        "payment_completed": "Payment completed",
    }
    return [
        {"key": key, "label": labels[key], "completed": i <= idx, "current": i == idx}
        for i, key in enumerate(order)
    ]


def serialize_application(db: Session, row: TrackedApplication) -> dict:
    scheme = catalogue.get_scheme(row.scheme_id) or {}
    payment_count = len(db.scalars(
        select(TrackedPayment.id).where(TrackedPayment.application_id == row.id)
    ).all())
    return {
        "id": row.id,
        "schemeId": row.scheme_id,
        "schemeTitle": scheme.get("shortTitle") or scheme.get("title") or row.scheme_id,
        "applicationReference": row.application_reference,
        "submittedOn": row.submitted_on.isoformat(),
        "stage": row.stage,
        "stageLabel": STAGE_LABELS.get(row.stage, row.stage),
        "progress": STAGE_PROGRESS.get(row.stage, 15),
        "stageTrace": _trace_for_stage(row.stage),
        "benefitAmount": row.benefit_amount,
        "notes": row.notes,
        "officialSourceLabel": scheme.get("officialSourceLabel"),
        "officialUrl": scheme.get("officialUrl"),
        "paymentCount": payment_count,
        "simulated": True,
        "notice": NOTICE,
        "createdAt": row.created_at.isoformat() if row.created_at else None,
        "updatedAt": row.updated_at.isoformat() if row.updated_at else None,
    }


def get_owned(db: Session, user: User, application_id: str) -> TrackedApplication:
    row = db.get(TrackedApplication, application_id)
    if row is None or row.user_id != user.id:
        raise ApiException(404, "NOT_FOUND", "Tracked application not found.")
    return row


def list_applications(db: Session, user: User) -> dict:
    rows = list(db.scalars(
        select(TrackedApplication)
        .where(TrackedApplication.user_id == user.id)
        .order_by(TrackedApplication.updated_at.desc())
        .limit(50)
    ).all())
    return {
        "items": [serialize_application(db, r) for r in rows],
        "total": len(rows),
        "simulated": True,
        "notice": NOTICE,
    }


def create_application(db: Session, user: User, body: ApplicationCreateIn) -> dict:
    _require_scheme(body.scheme_id)
    _check_no_secrets(body.application_reference, body.benefit_amount, body.notes)
    row = TrackedApplication(
        user_id=user.id,
        scheme_id=body.scheme_id,
        application_reference=body.application_reference,
        submitted_on=body.submitted_on,
        stage=body.stage,
        benefit_amount=body.benefit_amount,
        notes=body.notes,
    )
    db.add(row)
    document_service.record_event(
        db, user.id, None, "tracked_app_created",
        f"Added simulated tracker record for {body.scheme_id}",
    )
    db.commit()
    db.refresh(row)
    reminder_service.generate_reminders(db, user)
    return serialize_application(db, row)


def update_application(db: Session, user: User, application_id: str, body: ApplicationPatchIn) -> dict:
    row = get_owned(db, user, application_id)
    data = body.model_dump(exclude_unset=True)
    _check_no_secrets(
        data.get("application_reference"), data.get("benefit_amount"), data.get("notes")
    )
    for field, value in data.items():
        setattr(row, field, value)
    row.updated_at = _now()
    document_service.record_event(
        db, user.id, None, "tracked_app_updated",
        f"Updated simulated tracker stage to {row.stage}",
    )
    db.commit()
    db.refresh(row)
    reminder_service.generate_reminders(db, user)
    return serialize_application(db, row)


def delete_application(db: Session, user: User, application_id: str) -> dict:
    row = get_owned(db, user, application_id)
    db.delete(row)
    document_service.record_event(db, user.id, None, "tracked_app_deleted", "Removed simulated tracker record")
    db.commit()
    reminder_service.generate_reminders(db, user)
    return {"deleted": True, "id": application_id}


def serialize_payment(db: Session, row: TrackedPayment) -> dict:
    scheme = catalogue.get_scheme(row.scheme_id) or {}
    return {
        "id": row.id,
        "applicationId": row.application_id,
        "schemeId": row.scheme_id,
        "schemeTitle": scheme.get("shortTitle") or scheme.get("title") or row.scheme_id,
        "amountInr": row.amount_inr,
        "paidOn": row.paid_on.isoformat(),
        "reference": row.reference,
        "note": row.note,
        "isVerified": False,
        "simulated": True,
        "notice": "Self-reported demo entry — not a verified bank credit or DBT payment.",
        "createdAt": row.created_at.isoformat() if row.created_at else None,
    }


def list_payments(db: Session, user: User) -> dict:
    rows = list(db.scalars(
        select(TrackedPayment)
        .where(TrackedPayment.user_id == user.id)
        .order_by(TrackedPayment.created_at.desc())
        .limit(50)
    ).all())
    return {
        "items": [serialize_payment(db, r) for r in rows],
        "total": len(rows),
        "simulated": True,
        "notice": NOTICE,
    }


def create_payment(db: Session, user: User, body: PaymentCreateIn) -> dict:
    if not body.acknowledged_simulated:
        raise ApiException(
            400, "APPROVAL_REQUIRED",
            "Please confirm this is a self-reported demo entry, not a verified bank payment.",
        )
    _require_scheme(body.scheme_id)
    _check_no_secrets(body.reference, body.note)
    app_id = None
    if body.application_id:
        app = get_owned(db, user, body.application_id)
        app_id = app.id
    row = TrackedPayment(
        user_id=user.id,
        application_id=app_id,
        scheme_id=body.scheme_id,
        amount_inr=body.amount_inr,
        paid_on=body.paid_on,
        reference=body.reference,
        note=body.note,
    )
    db.add(row)
    document_service.record_event(
        db, user.id, None, "tracked_payment_added",
        f"Added self-reported simulated payment entry for {body.scheme_id}",
    )
    db.commit()
    db.refresh(row)
    return serialize_payment(db, row)


def delete_payment(db: Session, user: User, payment_id: str) -> dict:
    row = db.get(TrackedPayment, payment_id)
    if row is None or row.user_id != user.id:
        raise ApiException(404, "NOT_FOUND", "Payment entry not found.")
    db.delete(row)
    document_service.record_event(db, user.id, None, "tracked_payment_deleted", "Removed simulated payment entry")
    db.commit()
    return {"deleted": True, "id": payment_id}
