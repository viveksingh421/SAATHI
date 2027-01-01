"""Strict contracts for the citizen-entered SIMULATED application tracker."""

from datetime import date, timedelta
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from ..grievance.schemas import STAGES, Stage

FORBIDDEN_SECRET_WORDS = ("otp", "banking pin", "portal password", "cvv", "card pin", "aadhaar number")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


def _reasonable_date(v: date) -> date:
    today = date.today()
    if v > today:
        raise ValueError("Date cannot be in the future.")
    if v < today - timedelta(days=3650):
        raise ValueError("Please check the date.")
    return v


class ApplicationCreateIn(Strict):
    scheme_id: str = Field(min_length=1, max_length=80)
    application_reference: str = Field(min_length=3, max_length=80)
    submitted_on: date
    stage: Stage = "submitted"
    benefit_amount: str | None = Field(default=None, max_length=80)
    notes: str | None = Field(default=None, max_length=600)

    @field_validator("submitted_on")
    @classmethod
    def _check_date(cls, v: date) -> date:
        return _reasonable_date(v)


class ApplicationPatchIn(Strict):
    application_reference: str | None = Field(default=None, min_length=3, max_length=80)
    submitted_on: date | None = None
    stage: Stage | None = None
    benefit_amount: str | None = Field(default=None, max_length=80)
    notes: str | None = Field(default=None, max_length=600)

    @field_validator("submitted_on")
    @classmethod
    def _check_date(cls, v: date | None) -> date | None:
        return _reasonable_date(v) if v is not None else None


class PaymentCreateIn(Strict):
    scheme_id: str = Field(min_length=1, max_length=80)
    application_id: str | None = Field(default=None, max_length=36)
    amount_inr: int = Field(ge=1, le=100_000_000)
    paid_on: date
    reference: str | None = Field(default=None, max_length=80)
    note: str | None = Field(default=None, max_length=300)
    acknowledged_simulated: bool = False

    @field_validator("paid_on")
    @classmethod
    def _check_date(cls, v: date) -> date:
        return _reasonable_date(v)


__all__ = ["STAGES", "Stage", "FORBIDDEN_SECRET_WORDS", "ApplicationCreateIn", "ApplicationPatchIn", "PaymentCreateIn"]
