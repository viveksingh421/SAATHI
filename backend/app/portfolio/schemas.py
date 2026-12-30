import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from ..data.locations import INDIAN_STATES_AND_UTS
from ..schemas import DISTRICT_RE, NAME_RE
from .constants import (
    CATEGORIES,
    DISABILITY_STATUSES,
    EDUCATION_LEVELS,
    FAMILY_RELATIONS,
    GENDERS,
    INCOME_CATEGORIES,
    INCOME_CERTIFICATE_STATUSES,
    PURPOSES,
    SPECIAL_BENEFICIARIES,
)

ACADEMIC_YEAR_RE = re.compile(r"^(\d{4})-(\d{2})$")
MAX_FAMILY_MEMBERS = 20
MAX_INCOME_INR = 1_000_000_000


class Strict(BaseModel):
    # Unknown keys are rejected so a client can never write a field it is not meant to set.
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


def _check_not_clearable(model: BaseModel, names: tuple[str, ...]) -> None:
    for name in names:
        if name in model.model_fields_set and getattr(model, name) is None:
            raise ValueError(f"{name.replace('_', ' ').capitalize()} cannot be cleared.")


# ---------- section inputs (PATCH: only fields that are sent are changed; null clears) ----------

class PersonalIn(Strict):
    full_name: str | None = Field(default=None, min_length=2, max_length=100)
    date_of_birth: date | None = None
    gender: Literal[GENDERS] | None = None  # type: ignore[valid-type]
    state: str | None = Field(default=None, max_length=64)
    district: str | None = Field(default=None, max_length=80)
    address: str | None = Field(default=None, max_length=300)

    @field_validator("full_name")
    @classmethod
    def _name(cls, v: str | None) -> str | None:
        if v is not None and not NAME_RE.match(v):
            raise ValueError("Full name may contain only letters, spaces, apostrophes, dots and hyphens.")
        return v

    @field_validator("date_of_birth")
    @classmethod
    def _dob(cls, v: date | None) -> date | None:
        if v is None:
            return v
        today = date.today()
        if v > today:
            raise ValueError("Date of birth cannot be in the future.")
        if (today - v).days > 120 * 366:
            raise ValueError("Please check the date of birth.")
        return v

    @field_validator("state")
    @classmethod
    def _state(cls, v: str | None) -> str | None:
        if v is not None and v not in INDIAN_STATES_AND_UTS:
            raise ValueError("Select a valid state or union territory.")
        return v

    @field_validator("district")
    @classmethod
    def _district(cls, v: str | None) -> str | None:
        if v is not None and not DISTRICT_RE.match(v):
            raise ValueError("Enter a valid district name.")
        return v

    @model_validator(mode="after")
    def _required(self) -> "PersonalIn":
        _check_not_clearable(self, ("full_name", "state", "district"))
        return self


class EducationIn(Strict):
    education_level: Literal[EDUCATION_LEVELS] | None = None  # type: ignore[valid-type]
    course: str | None = Field(default=None, max_length=120)
    institution: str | None = Field(default=None, max_length=160)
    university_board: str | None = Field(default=None, max_length=160)
    academic_year: str | None = Field(default=None, max_length=9)
    previous_exam: str | None = Field(default=None, max_length=80)
    previous_score_percent: float | None = Field(default=None, ge=0, le=100)
    admission_year: int | None = Field(default=None, ge=1950)

    @field_validator("academic_year")
    @classmethod
    def _year(cls, v: str | None) -> str | None:
        if v is None:
            return v
        m = ACADEMIC_YEAR_RE.match(v)
        if not m or (int(m.group(1)) + 1) % 100 != int(m.group(2)):
            raise ValueError("Academic year must look like 2026-27.")
        return v

    @field_validator("admission_year")
    @classmethod
    def _admission(cls, v: int | None) -> int | None:
        if v is not None and v > date.today().year + 1:
            raise ValueError("Admission year cannot be in the future.")
        return v

    @model_validator(mode="after")
    def _clear(self) -> "EducationIn":
        _check_not_clearable(self, ("education_level",))
        return self


class FinancialIn(Strict):
    annual_family_income: int | None = Field(default=None, ge=0, le=MAX_INCOME_INR)
    income_certificate_status: Literal[INCOME_CERTIFICATE_STATUSES] | None = None  # type: ignore[valid-type]
    income_category: Literal[INCOME_CATEGORIES] | None = None  # type: ignore[valid-type]

    @model_validator(mode="after")
    def _clear(self) -> "FinancialIn":
        _check_not_clearable(self, ("annual_family_income", "income_certificate_status"))
        return self


class FamilyMemberIn(Strict):
    relation: Literal[FAMILY_RELATIONS]  # type: ignore[valid-type]
    age: int | None = Field(default=None, ge=0, le=120)
    is_dependent: bool = True


class FamilyIn(Strict):
    parents_occupation: str | None = Field(default=None, max_length=120)
    other_dependents_count: int | None = Field(default=None, ge=0, le=30)
    members: list[FamilyMemberIn] | None = Field(default=None, max_length=MAX_FAMILY_MEMBERS)

    @model_validator(mode="after")
    def _clear(self) -> "FamilyIn":
        _check_not_clearable(self, ("other_dependents_count",))
        return self


class AdditionalIn(Strict):
    """Sensitive section. Any non-null value requires `sensitive_data` consent (checked in the service)."""

    category: Literal[CATEGORIES] | None = None  # type: ignore[valid-type]
    occupation: str | None = Field(default=None, max_length=120)
    disability_status: Literal[DISABILITY_STATUSES] | None = None  # type: ignore[valid-type]
    disability_type: str | None = Field(default=None, max_length=80)
    special_beneficiary: Literal[SPECIAL_BENEFICIARIES] | None = None  # type: ignore[valid-type]


class ConsentIn(Strict):
    purpose: Literal[PURPOSES]  # type: ignore[valid-type]
    granted: bool


# ---------- outputs ----------

class ConsentOut(BaseModel):
    purpose: str
    title: str
    description: str
    granted: bool
    updated_at: datetime | None
    policy_version: str


class FamilyMemberOut(BaseModel):
    id: int
    relation: str
    age: int | None
    is_dependent: bool


class MissingField(BaseModel):
    field: str
    label: str
    section: str


class SectionProgress(BaseModel):
    key: str
    label: str
    percent: int | None  # None for sections with no required fields
    optional: bool


class Completion(BaseModel):
    percent: int
    required_total: int
    required_filled: int
    sections: list[SectionProgress]
    missing: list[MissingField]


class ProfileStatus(BaseModel):
    profile_version: int
    recommendations_stale: bool
    matching_enabled: bool
    last_change_fields: list[str]
    last_change_affects_matching: bool | None


class PortfolioOut(BaseModel):
    personal: dict
    education: dict
    financial: dict
    family: dict
    additional: dict
    additional_locked: bool
    consents: list[ConsentOut]
    completion: Completion
    status: ProfileStatus


class EngineFacts(BaseModel):
    age_years: int | None
    gender: str | None
    state: str
    district: str
    education_level: str | None
    course: str | None
    academic_year: str | None
    previous_score_percent: float | None
    admission_year: int | None
    annual_family_income: int | None
    income_certificate_status: str | None
    income_category: str | None
    other_dependents_count: int | None
    family_members: list[FamilyMemberOut]
    category: str | None
    disability_status: str | None
    special_beneficiary: str | None
    occupation: str | None


class EngineProfileOut(BaseModel):
    """Structured profile for the scheme matching engine.

    `facts` is null unless the user has consented to matching. `information_complete` is False while
    required facts are missing; the engine must report "insufficient information", not "eligible".
    """

    profile_version: int
    matching_enabled: bool
    information_complete: bool
    missing_fields: list[MissingField]
    recommendations_stale: bool
    facts: EngineFacts | None
    note: str
