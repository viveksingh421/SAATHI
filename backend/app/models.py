import uuid
from datetime import date, datetime, timezone

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    full_name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    mobile: Mapped[str] = mapped_column(String(10), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(128))
    state: Mapped[str] = mapped_column(String(64))
    district: Mapped[str] = mapped_column(String(80))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    terms_accepted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    privacy_accepted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    failed_login_count: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    sessions: Mapped[list["Session"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    reset_codes: Mapped[list["PasswordResetCode"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class Session(Base):
    """A refresh-token session. The refresh JWT's `jti` is the primary key; rotation revokes it."""

    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)  # == refresh token jti
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    user: Mapped[User] = relationship(back_populates="sessions")


class PasswordResetCode(Base):
    __tablename__ = "password_reset_codes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    code_hash: Mapped[str] = mapped_column(String(64))
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    user: Mapped[User] = relationship(back_populates="reset_codes")


class Portfolio(Base):
    """One citizen portfolio per user. Sensitive columns are only written with `sensitive_data` consent."""

    __tablename__ = "portfolios"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    # Personal
    date_of_birth: Mapped[date | None] = mapped_column(Date, nullable=True)
    gender: Mapped[str | None] = mapped_column(String(32), nullable=True)
    address: Mapped[str | None] = mapped_column(String(300), nullable=True)
    # Education
    education_level: Mapped[str | None] = mapped_column(String(40), nullable=True)
    course: Mapped[str | None] = mapped_column(String(120), nullable=True)
    institution: Mapped[str | None] = mapped_column(String(160), nullable=True)
    university_board: Mapped[str | None] = mapped_column(String(160), nullable=True)
    academic_year: Mapped[str | None] = mapped_column(String(9), nullable=True)
    previous_exam: Mapped[str | None] = mapped_column(String(80), nullable=True)
    previous_score_percent: Mapped[float | None] = mapped_column(Float, nullable=True)
    admission_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Financial
    annual_family_income: Mapped[int | None] = mapped_column(Integer, nullable=True)  # INR per year
    income_certificate_status: Mapped[str | None] = mapped_column(String(24), nullable=True)
    income_category: Mapped[str | None] = mapped_column(String(24), nullable=True)
    # Family
    parents_occupation: Mapped[str | None] = mapped_column(String(120), nullable=True)
    other_dependents_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Sensitive (requires sensitive_data consent)
    category: Mapped[str | None] = mapped_column(String(32), nullable=True)
    occupation: Mapped[str | None] = mapped_column(String(120), nullable=True)
    disability_status: Mapped[str | None] = mapped_column(String(24), nullable=True)
    disability_type: Mapped[str | None] = mapped_column(String(80), nullable=True)
    special_beneficiary: Mapped[str | None] = mapped_column(String(60), nullable=True)
    # Recommendation tracking
    profile_version: Mapped[int] = mapped_column(Integer, default=1)
    recommendations_version: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class FamilyMember(Base):
    __tablename__ = "family_members"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    relation: Mapped[str] = mapped_column(String(24))
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_dependent: Mapped[bool] = mapped_column(Boolean, default=True)


class ConsentRecord(Base):
    """Append-only consent log. The current state of a purpose is its most recent record."""

    __tablename__ = "consent_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    purpose: Mapped[str] = mapped_column(String(32))
    granted: Mapped[bool] = mapped_column(Boolean)
    policy_version: Mapped[str] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class ProfileChange(Base):
    """Which portfolio fields changed, and whether that affects scheme recommendations. Field names only, no values."""

    __tablename__ = "profile_changes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    fields: Mapped[str] = mapped_column(String(600))
    affects_matching: Mapped[bool] = mapped_column(Boolean)
    profile_version: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class SavedScheme(Base):
    """A user's bookmarked scheme."""

    __tablename__ = "saved_schemes"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    scheme_id: Mapped[str] = mapped_column(String(80), primary_key=True)
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class SchemeView(Base):
    """Most recent time a user opened a scheme's detail screen."""

    __tablename__ = "scheme_views"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    scheme_id: Mapped[str] = mapped_column(String(80), primary_key=True)
    viewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class VaultDocument(Base):
    """A user's encrypted document in the vault (Phase 6).

    The file itself lives on disk (see app/documents/storage.py) encrypted with a
    Fernet key; this row holds only metadata, the SHA-256 of the plaintext, the
    fields read by OCR, and the latest verification outcome. The raw OCR text is
    stored encrypted. Sensitive documents are never written anywhere public.
    """

    __tablename__ = "vault_documents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(32), index=True)
    original_filename: Mapped[str] = mapped_column(String(255))
    content_type: Mapped[str] = mapped_column(String(64))
    file_extension: Mapped[str] = mapped_column(String(8))  # canonical: .pdf | .jpg | .png
    size_bytes: Mapped[int] = mapped_column(Integer)
    sha256: Mapped[str] = mapped_column(String(64))
    storage_path: Mapped[str] = mapped_column(String(255))  # relative to the vault storage dir
    # Convenience mirrors of the most useful OCR fields, for search/display.
    document_number_masked: Mapped[str | None] = mapped_column(String(120), nullable=True)
    issuer: Mapped[str | None] = mapped_column(String(200), nullable=True)
    user_declared_expiry: Mapped[date | None] = mapped_column(Date, nullable=True)
    # OCR + verification outcome (JSON stored as text, like assistant messages).
    extracted_json: Mapped[str] = mapped_column(String(6000), default="{}")
    ocr_text_encrypted: Mapped[str | None] = mapped_column(String(60000), nullable=True)
    ocr_status: Mapped[str] = mapped_column(String(16), default="unavailable")  # done|unavailable|failed
    ocr_engine: Mapped[str] = mapped_column(String(32), default="none")
    ocr_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    ocr_word_count: Mapped[int] = mapped_column(Integer, default=0)
    verification_status: Mapped[str] = mapped_column(String(24), index=True, default="unable_to_verify")
    verification_summary: Mapped[str] = mapped_column(String(300), default="")
    verification_json: Mapped[str] = mapped_column(String(12000), default="[]")
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Consent captured at upload time (storage is required; AI reading is optional).
    consent_storage_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    consent_ai_ocr: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class DocumentEvent(Base):
    """Append-only audit trail for vault actions. Holds no file contents.

    `document_id` is set to NULL when the document is deleted so the trail
    (who did what, when) survives secure deletion of the document itself.
    """

    __tablename__ = "document_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    document_id: Mapped[str | None] = mapped_column(
        ForeignKey("vault_documents.id", ondelete="SET NULL"), nullable=True, index=True
    )
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    event_type: Mapped[str] = mapped_column(String(24))  # uploaded|downloaded|verified|renamed|recategorised|replaced|deleted
    detail: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class AssistantConversation(Base):
    """A per-user AI assistant conversation (language is the last language used)."""

    __tablename__ = "assistant_conversations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    language: Mapped[str] = mapped_column(String(8), default="en")
    title: Mapped[str] = mapped_column(String(140), default="New conversation")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    messages: Mapped[list["AssistantMessageRecord"]] = relationship(
        back_populates="conversation", cascade="all, delete-orphan"
    )


class AssistantMessageRecord(Base):
    """Chat turn. `sources` and `agent_trace` hold JSON arrays; no secrets are stored."""

    __tablename__ = "assistant_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    conversation_id: Mapped[str] = mapped_column(
        ForeignKey("assistant_conversations.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(16))  # user | assistant
    text: Mapped[str] = mapped_column(String(6000))
    language: Mapped[str] = mapped_column(String(8), default="en")
    sources: Mapped[str] = mapped_column(String(12000), default="[]")
    agent_trace: Mapped[str] = mapped_column(String(6000), default="[]")
    verification_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    conversation: Mapped[AssistantConversation] = relationship(back_populates="messages")


class SchemeChangeNotification(Base):
    """A personalised impact alert produced by the Scheme Change Impact Detector (Phase 7).

    Rows are derived from the clearly-labelled sample monitoring feed and the user's
    consented portfolio/vault. No personal data is written to the feed itself; this table
    stores only the generated explanation and read/dismiss state for that one user.
    """

    __tablename__ = "scheme_change_notifications"
    __table_args__ = (UniqueConstraint("user_id", "update_id", name="uq_change_user_update"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    update_id: Mapped[str] = mapped_column(String(80), index=True)
    scheme_id: Mapped[str] = mapped_column(String(80), index=True)
    severity: Mapped[str] = mapped_column(String(12), default="low")  # high|medium|low
    status: Mapped[str] = mapped_column(String(12), default="unread", index=True)  # unread|read|dismissed
    reasons_json: Mapped[str] = mapped_column(String(4000), default="[]")
    next_action: Mapped[str] = mapped_column(String(600), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ApplicationDraft(Base):
    """A consent-based, user-reviewed sample application draft (Phase 8 / Feature 8).

    Values come from the user's consented portfolio and verified vault documents.
    `overrides_json` holds only user-entered corrections. Nothing here is submitted
    to a government portal; approval records the citizen's own review.
    """

    __tablename__ = "application_drafts"
    __table_args__ = (UniqueConstraint("user_id", "scheme_id", name="uq_autofill_user_scheme"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    scheme_id: Mapped[str] = mapped_column(String(80), index=True)
    status: Mapped[str] = mapped_column(String(16), default="draft", index=True)  # draft|approved
    overrides_json: Mapped[str] = mapped_column(String(6000), default="{}")
    consent_autofill_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class RejectionAnalysis(Base):
    """A saved, indicative analysis of a rejection reason or notice (Phase 9 / Feature 9).

    Only the structured analysis is stored — never the full uploaded notice/file or its raw
    OCR text. Confirmed reasons are short quotes explicitly found in what the citizen supplied;
    all other explanations are labelled possibilities, never official decisions.
    """

    __tablename__ = "rejection_analyses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    scheme_id: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    source_type: Mapped[str] = mapped_column(String(8))  # text | notice
    status: Mapped[str] = mapped_column(String(20), default="analysed")  # analysed | unable_to_read
    ocr_engine: Mapped[str] = mapped_column(String(24), default="none")
    ocr_status: Mapped[str] = mapped_column(String(16), default="none")
    result_json: Mapped[str] = mapped_column(String(16000), default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class GrievanceDraft(Base):
    """A user-reviewed follow-up message or grievance draft (Phase 10 / Feature 10).

    Drafts are prepared from citizen-confirmed case facts and curated scheme directory
    metadata. They are never submitted automatically; approval only records the user's
    acknowledgement that they reviewed the text before submitting it themselves.
    """

    __tablename__ = "grievance_drafts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    scheme_id: Mapped[str] = mapped_column(String(80), index=True)
    application_reference: Mapped[str | None] = mapped_column(String(80), nullable=True)
    draft_type: Mapped[str] = mapped_column(String(16))  # follow_up | grievance
    status: Mapped[str] = mapped_column(String(16), default="draft", index=True)  # draft|approved
    subject: Mapped[str] = mapped_column(String(300))
    body: Mapped[str] = mapped_column(String(8000))
    case_json: Mapped[str] = mapped_column(String(2000), default="{}")
    assessment_json: Mapped[str] = mapped_column(String(3000), default="{}")
    channels_json: Mapped[str] = mapped_column(String(4000), default="[]")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Reminder(Base):
    """A personal, derived reminder (Phase 11 / Feature 3).

    Generated from the curated scheme directory, the user's own saved schemes/tracked
    applications, and their encrypted vault document metadata. Indicative deadlines and
    renewal notes are clearly labelled; these are not official government notices.
    """

    __tablename__ = "reminders"
    __table_args__ = (UniqueConstraint("user_id", "dedupe_key", name="uq_reminder_user_key"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    dedupe_key: Mapped[str] = mapped_column(String(160))
    kind: Mapped[str] = mapped_column(String(24), index=True)  # deadline|renewal|document_expiry|missing_document
    scheme_id: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    document_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    severity: Mapped[str] = mapped_column(String(12), default="medium")  # high|medium|low
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(String(600))
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    action_route: Mapped[str] = mapped_column(String(40), default="Notifications")
    action_label: Mapped[str] = mapped_column(String(80), default="View details")
    indicative: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    dismissed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class NotificationPreference(Base):
    """Per-user switches for the derived notification categories shown in Settings."""

    __tablename__ = "notification_preferences"
    __table_args__ = (UniqueConstraint("user_id", "kind", name="uq_notification_pref_user_kind"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(24))  # deadlines|documents|eligibility|scheme_updates
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class TrackedApplication(Base):
    """A citizen-entered application record in the SIMULATED tracker (Phase 12 / Feature 5).

    This is not a live government portal feed. No official status is claimed; the citizen
    records the reference, submission date and stage they see on their acknowledgement/portal.
    """

    __tablename__ = "tracked_applications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    scheme_id: Mapped[str] = mapped_column(String(80), index=True)
    application_reference: Mapped[str] = mapped_column(String(80))
    submitted_on: Mapped[date] = mapped_column(Date)
    stage: Mapped[str] = mapped_column(String(24), default="submitted")
    benefit_amount: Mapped[str | None] = mapped_column(String(80), nullable=True)
    notes: Mapped[str | None] = mapped_column(String(600), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class TrackedPayment(Base):
    """A self-reported, SIMULATED payment entry (not a verified bank credit)."""

    __tablename__ = "tracked_payments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    application_id: Mapped[str | None] = mapped_column(
        ForeignKey("tracked_applications.id", ondelete="SET NULL"), nullable=True, index=True
    )
    scheme_id: Mapped[str] = mapped_column(String(80), index=True)
    amount_inr: Mapped[int] = mapped_column(Integer)
    paid_on: Mapped[date] = mapped_column(Date)
    reference: Mapped[str | None] = mapped_column(String(80), nullable=True)
    note: Mapped[str | None] = mapped_column(String(300), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class LedgerEvent(Base):
    """Append-only entry in the local SIMULATED hash-chained payment ledger (Phase 13 / Feature 6).

    Only non-sensitive, hashed fields are written to the chain: no documents, bank account
    numbers, Aadhaar numbers, OTPs or free-text personal notes. This is a local demo ledger,
    not a public blockchain or proof of a bank transaction.
    """

    __tablename__ = "ledger_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    sequence: Mapped[int] = mapped_column(Integer, unique=True, index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    scheme_id: Mapped[str] = mapped_column(String(80))
    amount_inr: Mapped[int] = mapped_column(Integer)
    event_date: Mapped[date] = mapped_column(Date)
    reference_hash: Mapped[str] = mapped_column(String(64))
    prev_hash: Mapped[str] = mapped_column(String(64))
    hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
