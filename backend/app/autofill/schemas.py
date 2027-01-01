"""API contracts for smart autofill. Unknown keys are rejected on input."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from ..documents.schemas import ChecklistOut


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


FieldSource = Literal["portfolio", "document", "user", "empty"]
FieldConfidence = Literal["verified", "readable", "attention", "manual"]


class DraftIn(Strict):
    scheme_id: str = Field(min_length=1, max_length=80)
    consent_autofill: bool
    overrides: dict[str, str] = Field(default_factory=dict, max_length=30)


class OverridesIn(Strict):
    overrides: dict[str, str] = Field(default_factory=dict, max_length=30)


class ApproveIn(Strict):
    acknowledged: bool


class DraftFieldOut(BaseModel):
    key: str
    label: str
    value: str
    required: bool
    source: FieldSource
    source_detail: str | None = None
    confidence: FieldConfidence
    reason: str | None = None
    editable: bool = True


class DraftSummaryOut(BaseModel):
    total: int
    filled: int
    needs_review: int
    missing: int
    required_missing: int


class DraftOut(BaseModel):
    id: str
    scheme_id: str
    scheme_title: str
    official_url: str | None = None
    official_source_label: str | None = None
    status: Literal["draft", "approved"]
    simulated: bool = True
    fields: list[DraftFieldOut]
    summary: DraftSummaryOut
    documents: ChecklistOut
    consent_autofill_at: datetime
    created_at: datetime
    updated_at: datetime
    approved_at: datetime | None = None
    notice: str
    disclaimer: str


class DraftListItemOut(BaseModel):
    id: str
    scheme_id: str
    scheme_title: str
    status: Literal["draft", "approved"]
    required_missing: int
    needs_review: int
    updated_at: datetime
    approved_at: datetime | None = None


class DraftListOut(BaseModel):
    items: list[DraftListItemOut]
    total: int
