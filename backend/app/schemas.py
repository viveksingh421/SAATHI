import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from .data.locations import INDIAN_STATES_AND_UTS

NAME_RE = re.compile(r"^[A-Za-z][A-Za-z .'\-]{1,99}$")
DISTRICT_RE = re.compile(r"^[A-Za-z][A-Za-z .'\-()/]{1,79}$")
MOBILE_RE = re.compile(r"^[6-9]\d{9}$")
CODE_RE = re.compile(r"^\d{6}$")


def normalize_mobile(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    if digits.startswith("0") and len(digits) == 11:
        digits = digits[1:]
    return digits


def validate_password_strength(password: str) -> str:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters.")
    if len(password.encode("utf-8")) > 72:
        raise ValueError("Password must be at most 72 bytes.")
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        raise ValueError("Password must contain at least one letter and one number.")
    return password


class RegisterRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    mobile: str = Field(max_length=20)
    password: str = Field(min_length=8, max_length=128)
    state: str = Field(min_length=2, max_length=64)
    district: str = Field(min_length=2, max_length=80)
    accept_terms: bool
    accept_privacy: bool

    @field_validator("full_name")
    @classmethod
    def _name(cls, v: str) -> str:
        if not NAME_RE.match(v):
            raise ValueError("Full name may contain only letters, spaces, apostrophes, dots and hyphens.")
        return v

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return v.lower()

    @field_validator("mobile")
    @classmethod
    def _mobile(cls, v: str) -> str:
        normalized = normalize_mobile(v)
        if not MOBILE_RE.match(normalized):
            raise ValueError("Enter a valid 10-digit Indian mobile number starting with 6-9.")
        return normalized

    @field_validator("password")
    @classmethod
    def _password(cls, v: str) -> str:
        return validate_password_strength(v)

    @field_validator("state")
    @classmethod
    def _state(cls, v: str) -> str:
        if v not in INDIAN_STATES_AND_UTS:
            raise ValueError("Select a valid state or union territory.")
        return v

    @field_validator("district")
    @classmethod
    def _district(cls, v: str) -> str:
        if not DISTRICT_RE.match(v):
            raise ValueError("Enter a valid district name.")
        return v

    @model_validator(mode="after")
    def _consents(self) -> "RegisterRequest":
        if not self.accept_terms:
            raise ValueError("You must accept the Terms of Use.")
        if not self.accept_privacy:
            raise ValueError("You must accept the Privacy Policy.")
        return self


class LoginRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    identifier: str = Field(min_length=3, max_length=254, description="Email address or mobile number")
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=10, max_length=4096)


class LogoutRequest(BaseModel):
    refresh_token: str | None = Field(default=None, max_length=4096)


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=254)


class ResetPasswordRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=254)
    code: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("code")
    @classmethod
    def _code(cls, v: str) -> str:
        if not CODE_RE.match(v):
            raise ValueError("Reset code must be 6 digits.")
        return v

    @field_validator("new_password")
    @classmethod
    def _password(cls, v: str) -> str:
        return validate_password_strength(v)


class UserOut(BaseModel):
    id: str
    full_name: str
    email: str
    mobile: str
    state: str
    district: str
    onboarding_completed: bool
    created_at: datetime


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


class AccessTokenOut(BaseModel):
    """Result of a refresh: a new access token and a rotated refresh token."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int
    refresh_token: str


class ForgotPasswordOut(BaseModel):
    message: str
    dev_reset_code: str | None = None


class OnboardingOut(BaseModel):
    onboarding_completed: bool
