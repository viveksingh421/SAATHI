"""Delay assessment and user-approved grievance/follow-up draft generation.

Safety rules:
- Expected timelines are SIMULATED sample durations unless the citizen supplies a period
  from their own official acknowledgement (`official_expected_days`).
- A 'may be delayed' result is an indicative comparison, never an official finding.
- Drafts use only citizen-confirmed case facts and curated directory metadata; no OTPs,
  passwords or banking PINs are accepted.
- Nothing is submitted anywhere. Approval only records the citizen's own acknowledgement.
"""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..documents import service as document_service
from ..errors import ApiException
from ..models import GrievanceDraft, User
from ..schemes import catalogue
from . import timelines
from .schemas import CaseIn, DraftIn, DraftPatchIn

STAGE_LABELS = {
    "submitted": "Submitted",
    "under_review": "Under review",
    "documents_required": "Additional documents required",
    "approved": "Approved",
    "payment_processing": "Payment processing",
    "payment_completed": "Payment completed",
    "rejected": "Rejected",
}

FORBIDDEN_SECRET_WORDS = ("otp", "banking pin", "portal password", "cvv", "card pin")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _require_scheme(scheme_id: str) -> dict:
    scheme = catalogue.get_scheme(scheme_id)
    if scheme is None:
        raise ApiException(404, "SCHEME_NOT_FOUND", "Scheme not found.")
    return scheme


def _check_no_secrets(value: str | None) -> None:
    low = (value or "").lower()
    if any(word in low for word in FORBIDDEN_SECRET_WORDS):
        raise ApiException(
            422, "VALIDATION_ERROR",
            "Please remove OTPs, passwords or banking PINs. Scheme Saathi never needs them.",
        )


def assess_delay(case: CaseIn) -> dict:
    scheme = _require_scheme(case.scheme_id)
    today = date.today()
    days_elapsed = max(0, (today - case.submitted_on).days)
    channels = timelines.official_channels(case.scheme_id)

    base = {
        "schemeId": case.scheme_id,
        "schemeTitle": scheme["shortTitle"] or scheme["title"],
        "applicationReference": case.application_reference,
        "submittedOn": case.submitted_on.isoformat(),
        "stage": case.stage,
        "stageLabel": STAGE_LABELS[case.stage],
        "daysElapsed": days_elapsed,
        "officialSourceLabel": scheme["officialSourceLabel"],
        "officialUrl": scheme["officialUrl"],
        "channels": channels,
        "disclaimer": timelines.DISCLAIMER,
        "isOfficialFinding": False,
    }

    if case.stage in timelines.TERMINAL_STAGES:
        return {
            **base,
            "status": "closed",
            "expectedDays": None,
            "expectedBy": None,
            "daysOverdue": 0,
            "basis": None,
            "simulated": False,
            "notice": timelines.SIMULATED_NOTICE,
            "explanation": (
                f"Your case is marked '{STAGE_LABELS[case.stage]}', so a pending-delay check is "
                "not applicable. If a payment or benefit is still missing, use the official portal."
            ),
            "suggestedAction": "Check the official portal for the current record or choose the right stage.",
        }

    if case.official_expected_days is not None:
        expected_days = case.official_expected_days
        basis = "user_supplied_official"
        source = case.official_source_note or "the processing time you entered from your official acknowledgement"
        simulated = False
        notice = None
    else:
        sample = timelines.sample_timeline(case.scheme_id)
        if sample is None:
            return {
                **base,
                "status": "no_timeline",
                "expectedDays": None,
                "expectedBy": None,
                "daysOverdue": 0,
                "basis": None,
                "simulated": True,
                "notice": timelines.SIMULATED_NOTICE,
                "explanation": (
                    "No sample indicative timeline is available for this scheme. If your "
                    "acknowledgement or portal states an expected processing period, enter it "
                    "to check whether your application may be taking longer."
                ),
                "suggestedAction": "Add the official expected days from your acknowledgement, or contact the official helpdesk.",
            }
        expected_days = sample["sampleExpectedDays"]
        basis = "sample_indicative"
        source = f"a SIMULATED sample timeline ({expected_days} days, {sample['sampleNote']})"
        simulated = True
        notice = timelines.SIMULATED_NOTICE

    expected_by = case.submitted_on + timedelta(days=expected_days)
    days_overdue = max(0, (today - expected_by).days)
    if days_overdue == 0:
        status = "within_expected"
        explanation = (
            f"{days_elapsed} day(s) have passed since submission on {case.submitted_on.isoformat()}. "
            f"Based on {source}, an indicative completion date is {expected_by.isoformat()} — "
            "your case is within that window."
        )
        action = "Check the official portal closer to the expected date; keep your acknowledgement ready."
    elif days_overdue <= 14:
        status = "may_be_delayed"
        explanation = (
            f"{days_elapsed} day(s) have passed since submission on {case.submitted_on.isoformat()}. "
            f"Based on {source}, an indicative completion date was {expected_by.isoformat()} "
            f"({days_overdue} day(s) past). This suggests a possible delay, not an official finding."
        )
        action = "Send a polite follow-up to the official portal or nodal officer using the draft below."
    else:
        status = "delayed_against_timeline"
        explanation = (
            f"{days_elapsed} day(s) have passed since submission on {case.submitted_on.isoformat()}. "
            f"Based on {source}, an indicative completion date was {expected_by.isoformat()} "
            f"({days_overdue} day(s) past). This is an indicative comparison, not an official finding; "
            "consider a formal grievance through the official channel."
        )
        action = "Prepare a grievance draft with your reference and dates, review it, and submit it yourself on the official channel."

    return {
        **base,
        "status": status,
        "expectedDays": expected_days,
        "expectedBy": expected_by.isoformat(),
        "daysOverdue": days_overdue,
        "basis": basis,
        "simulated": simulated,
        "notice": notice,
        "explanation": explanation,
        "suggestedAction": action,
    }


def _compose_draft(body: DraftIn, assessment: dict) -> tuple[str, str]:
    _check_no_secrets(body.citizen_name)
    _check_no_secrets(body.extra_details)
    scheme = _require_scheme(body.case.scheme_id)
    ref = body.case.application_reference or "[Add your application reference]"
    name = body.citizen_name or "[Your full name]"
    stage = assessment["stageLabel"]
    expected = assessment["expectedBy"]
    timeline_line = (
        f"My acknowledgement indicates an expected processing period of {assessment['expectedDays']} day(s) "
        "(indicative date: "
        + (expected or "not available")
        + ")."
        if assessment["basis"] == "user_supplied_official"
        else (
            f"According to an indicative sample timeline used only for guidance, {assessment['expectedDays']} "
            f"day(s) would be about {expected}. I understand this is not an official service level."
            if assessment.get("expectedDays") else
            "I could not confirm an expected processing timeline from the information available."
        )
    )
    extra = f"\nAdditional details: {body.extra_details.strip()}\n" if body.extra_details else ""

    if body.draft_type == "follow_up":
        subject = f"Status enquiry — {scheme['shortTitle']} — {ref}"
        text = (
            f"To: {scheme['officialSourceLabel']} / Nodal Officer\n\n"
            f"Dear Sir/Madam,\n\n"
            f"I submitted an application for {scheme['title']} on {body.case.submitted_on.isoformat()} "
            f"(reference: {ref}). The status currently shown is: {stage}. "
            f"{assessment['daysElapsed']} day(s) have elapsed since submission. {timeline_line}"
            f"{extra}\n"
            f"Could you please let me know the current status, whether any verification is pending, "
            f"and whether any document or action is required from my side?\n\n"
            f"Name: {name}\n"
            f"Contact: [Your contact details]\n"
            f"Application reference: {ref}\n\n"
            "This draft was prepared with my details for my review. I will submit it myself through "
            "the official channel and understand that the scheme authority decides the outcome."
        )
    else:
        subject = f"Grievance regarding pending {scheme['shortTitle']} application — {ref}"
        text = (
            f"To: {scheme['officialSourceLabel']} — Grievance / Nodal Officer\n\n"
            f"Dear Sir/Madam,\n\n"
            f"I am writing regarding my application for {scheme['title']} submitted on "
            f"{body.case.submitted_on.isoformat()} (reference: {ref}). "
            f"The status shown is: {stage}, and {assessment['daysElapsed']} day(s) have passed "
            f"without clearance. {timeline_line}{extra}\n"
            f"I request that my application be reviewed, the pending verification or payment step "
            f"be checked, and an expected completion date or written reason be communicated to me.\n\n"
            f"Name: {name}\n"
            f"Contact: [Your contact details]\n"
            f"Application reference: {ref}\n"
            f"Submission date: {body.case.submitted_on.isoformat()}\n\n"
            "This draft was prepared with my details for my review. I will submit it myself through "
            "the official grievance channel and understand that the scheme authority decides the outcome."
        )
    return subject[:300], text[:8000]


def _case_dict(case: CaseIn) -> dict:
    return {
        "scheme_id": case.scheme_id,
        "application_reference": case.application_reference,
        "submitted_on": case.submitted_on.isoformat(),
        "stage": case.stage,
        "official_expected_days": case.official_expected_days,
        "official_source_note": case.official_source_note,
    }


def generate_draft(db: Session, user: User, body: DraftIn) -> dict:
    assessment = assess_delay(body.case)
    subject, text = _compose_draft(body, assessment)
    existing = db.scalar(
        select(GrievanceDraft).where(
            GrievanceDraft.user_id == user.id,
            GrievanceDraft.scheme_id == body.case.scheme_id,
            GrievanceDraft.draft_type == body.draft_type,
        )
    )
    if existing is None:
        existing = GrievanceDraft(
            user_id=user.id,
            scheme_id=body.case.scheme_id,
            application_reference=body.case.application_reference,
            draft_type=body.draft_type,
            status="draft",
        )
        db.add(existing)
    existing.application_reference = body.case.application_reference
    existing.subject = subject
    existing.body = text
    existing.case_json = json.dumps(_case_dict(body.case), ensure_ascii=False)
    existing.assessment_json = json.dumps(assessment, ensure_ascii=False)
    existing.channels_json = json.dumps(assessment["channels"], ensure_ascii=False)
    existing.status = "draft"
    existing.approved_at = None
    db.commit()
    db.refresh(existing)
    return serialize(existing)


def serialize(row: GrievanceDraft) -> dict:
    assessment = json.loads(row.assessment_json or "{}")
    return {
        "id": row.id,
        "schemeId": row.scheme_id,
        "schemeTitle": assessment.get("schemeTitle"),
        "applicationReference": row.application_reference,
        "draftType": row.draft_type,
        "status": row.status,
        "subject": row.subject,
        "body": row.body,
        "case": json.loads(row.case_json or "{}"),
        "assessment": assessment,
        "channels": json.loads(row.channels_json or "[]"),
        "approvalRequired": True,
        "submitted": False,
        "notice": timelines.SIMULATED_NOTICE if assessment.get("simulated") else None,
        "disclaimer": timelines.DISCLAIMER,
        "createdAt": row.created_at.isoformat() if row.created_at else None,
        "updatedAt": row.updated_at.isoformat() if row.updated_at else None,
        "approvedAt": row.approved_at.isoformat() if row.approved_at else None,
    }


def get_owned(db: Session, user: User, draft_id: str) -> GrievanceDraft:
    row = db.get(GrievanceDraft, draft_id)
    if row is None or row.user_id != user.id:
        raise ApiException(404, "NOT_FOUND", "Draft not found.")
    return row


def list_drafts(db: Session, user: User) -> dict:
    rows = list(db.scalars(
        select(GrievanceDraft)
        .where(GrievanceDraft.user_id == user.id)
        .order_by(GrievanceDraft.updated_at.desc())
        .limit(20)
    ).all())
    return {
        "items": [
            {
                "id": r.id,
                "schemeId": r.scheme_id,
                "schemeTitle": (json.loads(r.assessment_json or "{}")).get("schemeTitle"),
                "applicationReference": r.application_reference,
                "draftType": r.draft_type,
                "status": r.status,
                "subject": r.subject,
                "updatedAt": r.updated_at.isoformat() if r.updated_at else None,
                "approvedAt": r.approved_at.isoformat() if r.approved_at else None,
            }
            for r in rows
        ],
        "total": len(rows),
    }


def update_draft(db: Session, user: User, draft_id: str, body: DraftPatchIn) -> dict:
    row = get_owned(db, user, draft_id)
    _check_no_secrets(body.subject)
    _check_no_secrets(body.body)
    if body.subject is not None:
        row.subject = body.subject
    if body.body is not None:
        row.body = body.body
    if row.status == "approved":
        row.status = "draft"
        row.approved_at = None
    row.updated_at = _now()
    db.commit()
    return serialize(row)


def approve(db: Session, user: User, draft_id: str, acknowledged: bool) -> dict:
    if not acknowledged:
        raise ApiException(
            400, "APPROVAL_REQUIRED",
            "Please confirm you have reviewed this draft before approving it for your own submission.",
        )
    row = get_owned(db, user, draft_id)
    if row.status != "approved":
        row.status = "approved"
        row.approved_at = _now()
        row.updated_at = row.approved_at
        document_service.record_event(
            db, user.id, None, "grievance_approved",
            f"Reviewed {row.draft_type} draft for {row.scheme_id} (not submitted)",
        )
        db.commit()
    return serialize(row)


def delete(db: Session, user: User, draft_id: str) -> dict:
    row = get_owned(db, user, draft_id)
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": draft_id}
