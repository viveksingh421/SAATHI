"""Strict API contracts for delay detection and grievance drafts."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

STAGES = (
    "submitted", "under_review", "documents_required",
    "approved", "payment_processing", "payment_completed", "rejected",
)

Stage = Literal[STAGES]
DraftType = Literal["follow_up", "grievance"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class CaseIn(Strict):
    scheme_id: str = Field(min_length=1, max_length=80)
    application_reference: str | None = Field(default=None, max_length=80)
    submitted_on: date
    stage: Stage
    official_expected_days: int | None = Field(default=None, ge=1, le=730)
    official_source_note: str | None = Field(default=None, max_length=200)

    @field_validator("submitted_on")
    @classmethod
    def _reasonable_date(cls, v: date) -> date:
        from datetime import timedelta

        today = date.today()
        if v > today:
            raise ValueError("Submission date cannot be in the future.")
        if v < today - timedelta(days=3650):
            raise ValueError("Please check the submission date.")
        return v


class DraftIn(Strict):
    case: CaseIn
    draft_type: DraftType
    citizen_name: str | None = Field(default=None, max_length=100)
    extra_details: str | None = Field(default=None, max_length=600)


class DraftPatchIn(Strict):
    subject: str | None = Field(default=None, min_length=5, max_length=300)
    body: str | None = Field(default=None, min_length=30, max_length=8000)


class ApproveIn(Strict):
    acknowledged: bool
