"""API contracts for the document vault. Unknown keys are rejected on input."""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from . import constants as C


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# ---------- inputs ----------

class DocumentPatchIn(Strict):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = None
    user_declared_expiry: date | None = None

    @field_validator("category")
    @classmethod
    def _category(cls, v: str | None) -> str | None:
        if v is not None and v not in C.CATEGORIES:
            raise ValueError("Select a valid document category.")
        return v


class ChecklistIn(Strict):
    scheme_id: str = Field(min_length=1, max_length=80)


# ---------- outputs ----------

class ExtractedFieldsOut(BaseModel):
    name: str | None = None
    date_of_birth: str | None = None
    issue_date: str | None = None
    expiry_date: str | None = None
    document_number_masked: str | None = None
    issuer: str | None = None
    institution: str | None = None
    income_amount: int | None = None
    account_number_masked: str | None = None
    address: str | None = None
    caste_category: str | None = None
    image_width: int | None = None
    image_height: int | None = None


class OcrInfoOut(BaseModel):
    status: str
    engine: str
    confidence: float | None = None
    word_count: int


class WarningOut(BaseModel):
    code: str
    severity: str
    field: str | None = None
    message: str


class VerificationOut(BaseModel):
    status: str
    status_label: str
    summary: str
    warnings: list[WarningOut]
    disclaimer: str
    checked_at: datetime | None = None


class ConsentInfoOut(BaseModel):
    storage_at: datetime
    ai_ocr: bool


class DocumentOut(BaseModel):
    id: str
    title: str
    category: str
    category_label: str
    original_filename: str
    content_type: str
    file_extension: str
    size_bytes: int
    sha256: str
    document_number_masked: str | None = None
    issuer: str | None = None
    user_declared_expiry: date | None = None
    effective_expiry: date | None = None
    extracted: ExtractedFieldsOut
    ocr: OcrInfoOut
    verification: VerificationOut
    consent: ConsentInfoOut
    created_at: datetime
    updated_at: datetime


class DocumentSummaryOut(BaseModel):
    total: int
    verified: int
    needs_attention: int
    expired: int
    unable_to_verify: int


class DocumentListOut(BaseModel):
    items: list[DocumentOut]
    total: int
    summary: DocumentSummaryOut


class CategoryOut(BaseModel):
    key: str
    label: str
    description: str
    icon: str
    expiry_applicable: bool
    expected_fields: list[str]
    count: int


class CategoriesOut(BaseModel):
    categories: list[CategoryOut]
    allowed_types: list[str]
    max_file_mb: int
    max_storage_mb_per_user: int
    ai_ocr_available: bool
    disclaimer: str
    consent_notice: str


class DeleteOut(BaseModel):
    deleted: bool
    id: str


class MatchedDocumentOut(BaseModel):
    id: str
    title: str
    status: str
    status_label: str


class ChecklistItemOut(BaseModel):
    required_document: str
    category: str
    category_label: str
    optional: bool
    status: str  # satisfied | needs_attention | missing | manual_review
    matched_document: MatchedDocumentOut | None = None
    reasons: list[str]


class ChecklistSummaryOut(BaseModel):
    total: int
    satisfied: int
    needs_attention: int
    missing: int
    manual_review: int
    optional: int


class ChecklistOut(BaseModel):
    scheme_id: str
    scheme_title: str
    official_url: str | None = None
    summary: ChecklistSummaryOut
    vault_total: int
    items: list[ChecklistItemOut]
    disclaimer: str
    generated_at: str
