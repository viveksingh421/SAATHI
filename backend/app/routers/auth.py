import hmac
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..deps import get_current_user
from ..errors import ApiException
from ..models import PasswordResetCode, Session as AuthSession, User
from ..notifications import deliver_reset_code
from ..schemas import (
    AccessTokenOut,
    ForgotPasswordOut,
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    OnboardingOut,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenPair,
    UserOut,
    normalize_mobile,
)
from ..security import (
    DUMMY_HASH,
    REFRESH,
    TokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_reset_code,
    hash_password,
    hash_reset_code,
    verify_password,
)

router = APIRouter(prefix="/v1/auth", tags=["auth"])

INVALID_CREDENTIALS = "Incorrect email/mobile or password."


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(dt: datetime) -> datetime:
    # SQLite returns naive datetimes even for timezone=True columns; treat them as UTC.
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        mobile=user.mobile,
        state=user.state,
        district=user.district,
        onboarding_completed=user.onboarding_completed,
        created_at=_aware(user.created_at),
    )


def _issue_session(db: Session, user: User) -> tuple[str, str, int]:
    access, expires_in = create_access_token(user.id)
    refresh, session_id, expires_at = create_refresh_token(user.id)
    db.add(AuthSession(id=session_id, user_id=user.id, expires_at=expires_at))
    return access, refresh, expires_in


def _find_user_by_identifier(db: Session, identifier: str) -> User | None:
    value = identifier.strip()
    if "@" in value:
        return db.scalar(select(User).where(User.email == value.lower()))
    mobile = normalize_mobile(value)
    return db.scalar(select(User).where(User.mobile == mobile))


def _revoke_all_sessions(db: Session, user_id: str) -> None:
    db.execute(
        update(AuthSession)
        .where(AuthSession.user_id == user_id, AuthSession.revoked_at.is_(None))
        .values(revoked_at=_now())
    )


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=TokenPair)
def register(body: RegisterRequest, db: Session = Depends(get_db)) -> TokenPair:
    existing = db.scalar(select(User).where((User.email == body.email) | (User.mobile == body.mobile)))
    if existing is not None:
        raise ApiException(409, "CONFLICT", "An account with this email or mobile number already exists.")

    now = _now()
    user = User(
        full_name=body.full_name,
        email=body.email,
        mobile=body.mobile,
        password_hash=hash_password(body.password),
        state=body.state,
        district=body.district,
        terms_accepted_at=now,
        privacy_accepted_at=now,
    )
    db.add(user)
    db.flush()
    access, refresh, expires_in = _issue_session(db, user)
    db.commit()
    return TokenPair(
        access_token=access,
        refresh_token=refresh,
        expires_in=expires_in,
        user=_user_out(user),
    )


@router.post("/login", response_model=TokenPair)
def login(body: LoginRequest, db: Session = Depends(get_db)) -> TokenPair:
    settings = get_settings()
    user = _find_user_by_identifier(db, body.identifier)
    if user is None:
        verify_password(body.password, DUMMY_HASH)  # constant-ish timing
        raise ApiException(401, "INVALID_CREDENTIALS", INVALID_CREDENTIALS)

    now = _now()
    if user.locked_until and _aware(user.locked_until) > now:
        raise ApiException(
            429,
            "ACCOUNT_LOCKED",
            "Too many failed attempts. Try again later or reset your password.",
        )
    if not user.is_active:
        raise ApiException(403, "ACCOUNT_DISABLED", "This account is disabled. Contact support.")

    if not verify_password(body.password, user.password_hash):
        user.failed_login_count += 1
        if user.failed_login_count >= settings.login_max_failures:
            user.locked_until = now + timedelta(minutes=settings.login_lockout_minutes)
            user.failed_login_count = 0
        db.commit()
        raise ApiException(401, "INVALID_CREDENTIALS", INVALID_CREDENTIALS)

    user.failed_login_count = 0
    user.locked_until = None
    access, refresh, expires_in = _issue_session(db, user)
    db.commit()
    return TokenPair(access_token=access, refresh_token=refresh, expires_in=expires_in, user=_user_out(user))


@router.post("/refresh", response_model=AccessTokenOut)
def refresh_tokens(body: RefreshRequest, db: Session = Depends(get_db)) -> AccessTokenOut:
    """Rotates the refresh token. Presenting an already-revoked token revokes every session of that user."""
    expired = ApiException(401, "INVALID_TOKEN", "Your session has expired. Please sign in again.")
    try:
        payload = decode_token(body.refresh_token, REFRESH)
    except TokenError as exc:
        raise expired from exc

    session = db.get(AuthSession, payload["jti"])
    if session is None or session.user_id != payload["sub"]:
        raise expired
    if session.revoked_at is not None:
        _revoke_all_sessions(db, session.user_id)  # possible token theft: kill all sessions
        db.commit()
        raise expired
    if _aware(session.expires_at) <= _now():
        raise expired

    user = db.get(User, session.user_id)
    if user is None or not user.is_active:
        raise expired

    session.revoked_at = _now()
    access, refresh, expires_in = _issue_session(db, user)
    db.commit()
    return AccessTokenOut(access_token=access, refresh_token=refresh, expires_in=expires_in)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(body: LogoutRequest, db: Session = Depends(get_db)) -> None:
    """Revokes the session behind the given refresh token. Idempotent; never reveals session state."""
    if body.refresh_token:
        try:
            payload = decode_token(body.refresh_token, REFRESH)
        except TokenError:
            return None
        session = db.get(AuthSession, payload["jti"])
        if session is not None and session.revoked_at is None:
            session.revoked_at = _now()
            db.commit()
    return None


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> UserOut:
    return _user_out(user)


@router.post("/onboarding/complete", response_model=OnboardingOut)
def complete_onboarding(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> OnboardingOut:
    """Marks the introduction as seen (either completed or skipped). Profile completion stays optional."""
    user.onboarding_completed = True
    db.commit()
    return OnboardingOut(onboarding_completed=True)


@router.post("/forgot-password", response_model=ForgotPasswordOut)
def forgot_password(body: ForgotPasswordRequest, db: Session = Depends(get_db)) -> ForgotPasswordOut:
    """Always returns the same message, so it cannot be used to discover registered accounts."""
    generic = "If an account exists for that email or mobile, a reset code has been sent."
    user = _find_user_by_identifier(db, body.identifier)
    if user is None or not user.is_active:
        return ForgotPasswordOut(message=generic)

    now = _now()
    # Invalidate any outstanding codes so only the latest one works.
    db.execute(
        update(PasswordResetCode)
        .where(PasswordResetCode.user_id == user.id, PasswordResetCode.used_at.is_(None))
        .values(used_at=now)
    )
    code = generate_reset_code()
    settings = get_settings()
    db.add(
        PasswordResetCode(
            user_id=user.id,
            code_hash=hash_reset_code(user.id, code),
            expires_at=now + timedelta(minutes=settings.reset_code_minutes),
        )
    )
    db.commit()
    deliver_reset_code(user, code)
    dev_code = code if settings.expose_reset_code else None
    return ForgotPasswordOut(message=generic, dev_reset_code=dev_code)


@router.post("/reset-password", status_code=status.HTTP_200_OK)
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)) -> dict:
    settings = get_settings()
    invalid = ApiException(400, "INVALID_RESET_CODE", "The reset code is invalid or has expired. Request a new one.")

    user = _find_user_by_identifier(db, body.identifier)
    if user is None:
        raise invalid

    now = _now()
    reset = db.scalar(
        select(PasswordResetCode)
        .where(PasswordResetCode.user_id == user.id, PasswordResetCode.used_at.is_(None))
        .order_by(PasswordResetCode.created_at.desc())
        .limit(1)
    )
    if reset is None or _aware(reset.expires_at) <= now or reset.attempts >= settings.reset_code_max_attempts:
        raise invalid

    expected = hash_reset_code(user.id, body.code)
    if not hmac.compare_digest(expected, reset.code_hash):
        reset.attempts += 1
        db.commit()
        raise invalid

    user.password_hash = hash_password(body.new_password)
    user.failed_login_count = 0
    user.locked_until = None
    reset.used_at = now
    _revoke_all_sessions(db, user.id)  # sign out every device after a password change
    db.commit()
    return {"message": "Your password has been reset. Please sign in with your new password."}
