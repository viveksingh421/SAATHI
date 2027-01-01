"""Strict contract for appending a simulated ledger event."""

from datetime import date, timedelta

from pydantic import BaseModel, ConfigDict, Field, field_validator


class LedgerEventIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    scheme_id: str = Field(min_length=1, max_length=80)
    amount_inr: int = Field(ge=1, le=100_000_000)
    event_date: date
    reference: str | None = Field(default=None, max_length=80)
    acknowledged_simulated: bool = False

    @field_validator("event_date")
    @classmethod
    def _check_date(cls, v: date) -> date:
        today = date.today()
        if v > today:
            raise ValueError("Event date cannot be in the future.")
        if v < today - timedelta(days=3650):
            raise ValueError("Please check the event date.")
        return v
