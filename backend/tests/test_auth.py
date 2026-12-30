import time

import bcrypt
import jwt
import pytest
from sqlalchemy import select

from app.db import SessionLocal
from app.models import User
from app.security import ACCESS, REFRESH, create_access_token
from tests.conftest import VALID_USER


def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ---------- registration ----------

def test_register_returns_tokens_and_normalised_user(client):
    res = client.post("/v1/auth/register", json=VALID_USER)
    assert res.status_code == 201
    body = res.json()
    assert body["access_token"] and body["refresh_token"]
    assert body["user"]["email"] == "aarav.deshpande@example.in"
    assert body["user"]["mobile"] == "9876543210"
    assert body["user"]["onboarding_completed"] is False
    assert "password" not in body["user"] and "password_hash" not in body["user"]


def test_password_is_stored_as_bcrypt_hash_never_plaintext(client, registered):
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == "aarav.deshpande@example.in"))
        assert user.password_hash != VALID_USER["password"]
        assert user.password_hash.startswith("$2b$12$")
        assert bcrypt.checkpw(VALID_USER["password"].encode(), user.password_hash.encode())


def test_duplicate_email_or_mobile_conflicts(client, registered):
    res = client.post("/v1/auth/register", json={**VALID_USER, "mobile": "9000000001"})
    assert res.status_code == 409
    assert res.json()["error"]["code"] == "CONFLICT"
    res = client.post("/v1/auth/register", json={**VALID_USER, "email": "other@example.in"})
    assert res.status_code == 409


@pytest.mark.parametrize(
    "field,value,fragment",
    [
        ("email", "not-an-email", "email"),
        ("mobile", "12345", "mobile"),
        ("mobile", "5555555555", "mobile"),
        ("password", "short1", "8 characters"),
        ("password", "allletters", "letter and one number"),
        ("password", "12345678", "letter and one number"),
        ("full_name", "A", "full name"),
        ("full_name", "R2D2 Robot", "full name"),
        ("state", "Atlantis", "state"),
        ("district", "", "district"),
    ],
)
def test_registration_validation_rejects_bad_input(client, field, value, fragment):
    res = client.post("/v1/auth/register", json={**VALID_USER, field: value})
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "VALIDATION_ERROR"
    assert fragment in res.json()["error"]["message"].lower()


def test_registration_requires_both_consents(client):
    res = client.post("/v1/auth/register", json={**VALID_USER, "accept_terms": False})
    assert res.status_code == 422
    res = client.post("/v1/auth/register", json={**VALID_USER, "accept_privacy": False})
    assert res.status_code == 422
    assert "Privacy" in res.json()["error"]["message"]


def test_mobile_accepts_country_code_prefix(client):
    res = client.post("/v1/auth/register", json={**VALID_USER, "mobile": "+91 98765 43210"})
    assert res.status_code == 201
    assert res.json()["user"]["mobile"] == "9876543210"


# ---------- login ----------

def test_login_by_email_and_by_mobile(client, registered):
    ok = client.post("/v1/auth/login", json={"identifier": "AARAV.deshpande@example.in", "password": "Secure123"})
    assert ok.status_code == 200
    ok2 = client.post("/v1/auth/login", json={"identifier": "+91 9876543210", "password": "Secure123"})
    assert ok2.status_code == 200
    assert ok2.json()["user"]["id"] == registered["user"]["id"]


def test_login_wrong_password_and_unknown_user_return_same_error(client, registered):
    wrong = client.post("/v1/auth/login", json={"identifier": VALID_USER["email"], "password": "Wrong999"})
    unknown = client.post("/v1/auth/login", json={"identifier": "nobody@example.in", "password": "Wrong999"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["error"]["message"] == unknown.json()["error"]["message"]


def test_account_locks_after_repeated_failures(client, registered):
    for _ in range(5):
        client.post("/v1/auth/login", json={"identifier": VALID_USER["email"], "password": "Wrong999"})
    locked = client.post("/v1/auth/login", json={"identifier": VALID_USER["email"], "password": "Secure123"})
    assert locked.status_code == 429
    assert locked.json()["error"]["code"] == "ACCOUNT_LOCKED"


def test_access_token_is_signed_jwt_with_expiry(registered):
    from app.config import get_settings

    payload = jwt.decode(registered["access_token"], get_settings().jwt_secret, algorithms=["HS256"])
    assert payload["type"] == ACCESS
    assert payload["exp"] - payload["iat"] == get_settings().access_token_minutes * 60


# ---------- protected routes & session ----------

def test_me_requires_valid_access_token(client, registered):
    assert client.get("/v1/auth/me").status_code == 401
    assert client.get("/v1/auth/me", headers=auth_header("garbage")).status_code == 401
    res = client.get("/v1/auth/me", headers=auth_header(registered["access_token"]))
    assert res.status_code == 200
    assert res.json()["email"] == "aarav.deshpande@example.in"


def test_refresh_token_cannot_be_used_as_access_token(client, registered):
    res = client.get("/v1/auth/me", headers=auth_header(registered["refresh_token"]))
    assert res.status_code == 401


def test_expired_access_token_is_reported_as_expired(client, registered):
    from app.config import get_settings
    from app.security import decode_token
    import datetime as dt

    now = dt.datetime.now(dt.timezone.utc)
    expired = jwt.encode(
        {"sub": registered["user"]["id"], "type": ACCESS, "jti": "x",
         "iat": now - dt.timedelta(hours=2), "exp": now - dt.timedelta(hours=1)},
        get_settings().jwt_secret, algorithm="HS256",
    )
    res = client.get("/v1/auth/me", headers=auth_header(expired))
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "TOKEN_EXPIRED"


def test_refresh_rotates_tokens_and_old_refresh_is_single_use(client, registered):
    old_refresh = registered["refresh_token"]
    res = client.post("/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert res.status_code == 200
    new = res.json()
    assert new["refresh_token"] != old_refresh
    assert client.get("/v1/auth/me", headers=auth_header(new["access_token"])).status_code == 200

    # Re-using the rotated token is treated as theft and revokes every session of the user.
    reuse = client.post("/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert reuse.status_code == 401
    still = client.post("/v1/auth/refresh", json={"refresh_token": new["refresh_token"]})
    assert still.status_code == 401


def test_logout_revokes_refresh_session(client, registered):
    res = client.post("/v1/auth/logout", json={"refresh_token": registered["refresh_token"]})
    assert res.status_code == 204
    res = client.post("/v1/auth/refresh", json={"refresh_token": registered["refresh_token"]})
    assert res.status_code == 401


def test_logout_is_idempotent_and_tolerates_garbage(client, registered):
    assert client.post("/v1/auth/logout", json={"refresh_token": "not-a-token-at-all"}).status_code == 204
    assert client.post("/v1/auth/logout", json={}).status_code == 204
    token = registered["refresh_token"]
    assert client.post("/v1/auth/logout", json={"refresh_token": token}).status_code == 204
    assert client.post("/v1/auth/logout", json={"refresh_token": token}).status_code == 204


def test_session_persists_across_restart_simulation(client, registered):
    """Refresh tokens are stateless JWTs backed by the DB, so a new client instance can resume."""
    with client as fresh:
        res = fresh.post("/v1/auth/refresh", json={"refresh_token": registered["refresh_token"]})
        assert res.status_code == 200
        me = fresh.get("/v1/auth/me", headers=auth_header(res.json()["access_token"]))
        assert me.json()["full_name"] == VALID_USER["full_name"]


def test_onboarding_complete_flag(client, registered):
    headers = auth_header(registered["access_token"])
    assert client.post("/v1/auth/onboarding/complete", headers=headers).json()["onboarding_completed"] is True
    assert client.get("/v1/auth/me", headers=headers).json()["onboarding_completed"] is True


# ---------- forgot / reset password ----------

def _request_code(client, identifier):
    res = client.post("/v1/auth/forgot-password", json={"identifier": identifier})
    assert res.status_code == 200
    return res.json()


def test_forgot_password_response_is_generic_for_unknown_accounts(client, registered):
    known = _request_code(client, VALID_USER["email"])
    unknown = _request_code(client, "ghost@example.in")
    assert known["message"] == unknown["message"]
    assert unknown["dev_reset_code"] is None
    assert known["dev_reset_code"] and len(known["dev_reset_code"]) == 6


def test_reset_password_full_flow_and_revokes_sessions(client, registered):
    code = _request_code(client, VALID_USER["email"])["dev_reset_code"]
    res = client.post(
        "/v1/auth/reset-password",
        json={"identifier": "9876543210", "code": code, "new_password": "NewPass456"},
    )
    assert res.status_code == 200

    # Old password no longer works; new one does.
    assert client.post("/v1/auth/login", json={"identifier": VALID_USER["email"], "password": "Secure123"}).status_code == 401
    assert client.post("/v1/auth/login", json={"identifier": VALID_USER["email"], "password": "NewPass456"}).status_code == 200
    # Existing refresh sessions were revoked.
    assert client.post("/v1/auth/refresh", json={"refresh_token": registered["refresh_token"]}).status_code == 401


def test_reset_code_is_single_use(client, registered):
    code = _request_code(client, VALID_USER["email"])["dev_reset_code"]
    body = {"identifier": VALID_USER["email"], "code": code, "new_password": "NewPass456"}
    assert client.post("/v1/auth/reset-password", json=body).status_code == 200
    again = client.post("/v1/auth/reset-password", json=body)
    assert again.status_code == 400
    assert again.json()["error"]["code"] == "INVALID_RESET_CODE"


def test_reset_code_wrong_guess_and_attempt_limit(client, registered):
    real = _request_code(client, VALID_USER["email"])["dev_reset_code"]
    wrong = "000000" if real != "000000" else "111111"
    for _ in range(5):
        res = client.post("/v1/auth/reset-password",
                          json={"identifier": VALID_USER["email"], "code": wrong, "new_password": "NewPass456"})
        assert res.status_code == 400
    # After 5 wrong attempts even the correct code is refused.
    res = client.post("/v1/auth/reset-password",
                      json={"identifier": VALID_USER["email"], "code": real, "new_password": "NewPass456"})
    assert res.status_code == 400


def test_requesting_new_code_invalidates_previous_one(client, registered):
    first = _request_code(client, VALID_USER["email"])["dev_reset_code"]
    second = _request_code(client, VALID_USER["email"])["dev_reset_code"]
    if first != second:
        res = client.post("/v1/auth/reset-password",
                          json={"identifier": VALID_USER["email"], "code": first, "new_password": "NewPass456"})
        assert res.status_code == 400
    res = client.post("/v1/auth/reset-password",
                      json={"identifier": VALID_USER["email"], "code": second, "new_password": "NewPass456"})
    assert res.status_code == 200


def test_reset_rejects_weak_new_password(client, registered):
    code = _request_code(client, VALID_USER["email"])["dev_reset_code"]
    res = client.post("/v1/auth/reset-password",
                      json={"identifier": VALID_USER["email"], "code": code, "new_password": "weakpassword"})
    assert res.status_code == 422


def test_reset_code_expires(client, registered):
    from datetime import datetime, timedelta, timezone
    from app.models import PasswordResetCode

    code = _request_code(client, VALID_USER["email"])["dev_reset_code"]
    with SessionLocal() as db:
        row = db.scalar(select(PasswordResetCode).order_by(PasswordResetCode.created_at.desc()))
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
    res = client.post("/v1/auth/reset-password",
                      json={"identifier": VALID_USER["email"], "code": code, "new_password": "NewPass456"})
    assert res.status_code == 400


def test_reset_code_is_stored_hashed(client, registered):
    from app.models import PasswordResetCode

    code = _request_code(client, VALID_USER["email"])["dev_reset_code"]
    with SessionLocal() as db:
        row = db.scalar(select(PasswordResetCode).order_by(PasswordResetCode.created_at.desc()))
        assert row.code_hash != code and code not in row.code_hash


def test_production_forces_reset_code_hidden_and_requires_secret(monkeypatch):
    from app.config import get_settings

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("EXPOSE_RESET_CODE", "true")
    monkeypatch.setenv("JWT_SECRET", "short")
    get_settings.cache_clear()
    try:
        with pytest.raises(RuntimeError):
            get_settings()  # too-short secret is refused in production
        monkeypatch.setenv("JWT_SECRET", "p" * 40)
        monkeypatch.setenv("DOCUMENT_ENCRYPTION_KEY", "test-document-key-for-production-guard")
        get_settings.cache_clear()
        assert get_settings().expose_reset_code is False
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()


def test_validation_details_are_friendly_per_field(client):
    res = client.post("/v1/auth/register", json={**VALID_USER, "mobile": "1234"})
    assert res.status_code == 422
    details = res.json()["error"]["details"]
    assert details["mobile"].startswith("Enter a valid 10-digit")
    assert "Value error" not in str(details)
