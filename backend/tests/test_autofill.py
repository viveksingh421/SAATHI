"""Phase 8 / Feature 8 — consent-based smart autofill draft tests."""

import json

from app.db import SessionLocal
from app.models import DocumentEvent, VaultDocument
from tests.conftest import VALID_USER
from tests.test_schemes import fill_profile, grant, hdr


def _add_doc(uid: str, category: str, title: str, extracted: dict, status: str = "verified") -> VaultDocument:
    with SessionLocal() as db:
        doc = VaultDocument(
            user_id=uid,
            title=title,
            category=category,
            original_filename="scan.pdf",
            content_type="application/pdf",
            file_extension=".pdf",
            size_bytes=128,
            sha256="0" * 64,
            storage_path="unused.enc",
            extracted_json=json.dumps(extracted, ensure_ascii=False),
            ocr_status="done",
            verification_status=status,
            consent_ai_ocr=False,
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)
        return doc


def _uid(client, token) -> str:
    from app.models import User
    with SessionLocal() as db:
        email = client.get("/v1/auth/me", headers=hdr(token)).json()["email"]
        return db.query(User).filter(User.email == email.lower()).one().id


def _grant_docs(uid: str):
    with SessionLocal() as db:
        from app.models import ConsentRecord
        from app.documents import constants as C
        db.add(ConsentRecord(
            user_id=uid, purpose=C.PURPOSE_DOCUMENT_STORAGE,
            granted=True, policy_version=C.POLICY_VERSION,
        ))
        db.commit()


def _draft(client, token, scheme_id="nsp-post-matric", **extra):
    return client.post(
        "/v1/autofill/drafts",
        json={"scheme_id": scheme_id, "consent_autofill": True, **extra},
        headers=hdr(token),
    )


# ---------- auth & consent ----------

def test_autofill_requires_auth_consent_and_known_scheme(client, registered):
    assert client.get("/v1/autofill/drafts").status_code == 401
    assert client.post(
        "/v1/autofill/drafts",
        json={"scheme_id": "nsp-post-matric", "consent_autofill": True},
    ).status_code == 401

    t = registered["access_token"]
    no_consent = _draft(client, t, consent_autofill=False)
    assert no_consent.status_code == 403
    assert no_consent.json()["error"]["code"] == "CONSENT_REQUIRED"

    missing = _draft(client, t, scheme_id="no-such-scheme")
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "SCHEME_NOT_FOUND"


# ---------- field resolution ----------

def test_draft_fills_from_consented_portfolio_and_verified_documents(client, registered):
    t = registered["access_token"]
    fill_profile(client, t)
    uid = _uid(client, t)
    _grant_docs(uid)
    _add_doc(uid, "aadhaar_identity", "Aadhaar Card", {
        "name": VALID_USER["full_name"], "document_number_masked": "XXXX-XXXX-1234",
    }, "verified")

    res = _draft(client, t)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["simulated"] is True
    assert body["status"] == "draft"
    assert "SIMULATED" in body["notice"]
    assert body["official_url"].startswith("https://")
    assert body["documents"]["scheme_id"] == "nsp-post-matric"
    assert body["summary"]["required_missing"] == 0
    assert body["summary"]["filled"] >= 8

    by_key = {f["key"]: f for f in body["fields"]}
    assert by_key["full_name"]["value"] == VALID_USER["full_name"]
    assert by_key["full_name"]["source"] == "portfolio"
    assert by_key["date_of_birth"]["value"] == "2005-08-15"
    assert by_key["annual_family_income"]["value"] == "240000"
    assert by_key["institution"]["value"] == "College of Engineering Pune"
    assert by_key["identity_number_masked"]["value"] == "XXXX-XXXX-1234"
    assert by_key["identity_number_masked"]["source"] == "document"
    assert by_key["identity_number_masked"]["source_detail"] == "Aadhaar Card"
    assert by_key["identity_number_masked"]["confidence"] == "verified"


def test_expired_or_attention_document_is_not_autofilled(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    grant(client, t, "scheme_matching")
    uid = _uid(client, t)
    _grant_docs(uid)
    _add_doc(uid, "income_certificate", "Old Income Certificate", {"income_amount": 180000}, "expired")

    body = _draft(client, t).json()
    income = next(f for f in body["fields"] if f["key"] == "annual_family_income")
    assert income["value"] == ""
    assert income["source"] == "document"
    assert income["confidence"] == "attention"
    assert "expired" in (income["reason"] or "").lower()
    assert body["summary"]["needs_review"] >= 1

    # A verified income certificate does fill the same field.
    _add_doc(uid, "income_certificate", "Current Income Certificate", {"income_amount": 180000}, "verified")
    body2 = _draft(client, t).json()
    income2 = next(f for f in body2["fields"] if f["key"] == "annual_family_income")
    assert income2["value"] == "180000"
    assert income2["source"] == "document"
    assert income2["confidence"] == "verified"


def test_sensitive_fields_require_sensitive_consent(client, registered):
    t = registered["access_token"]
    fill_profile(client, t)  # includes sensitive_data consent
    client.patch("/v1/portfolio/additional", json={"category": "SC"}, headers=hdr(t))
    with_value = next(f for f in _draft(client, t).json()["fields"] if f["key"] == "category")
    assert with_value["value"] == "SC"

    client.post("/v1/portfolio/consents", json={"purpose": "sensitive_data", "granted": False}, headers=hdr(t))
    without = next(f for f in _draft(client, t).json()["fields"] if f["key"] == "category")
    assert without["value"] == ""
    assert "sensitive-data consent" in (without["reason"] or "").lower()


# ---------- overrides & approval ----------

def test_overrides_are_user_sourced_and_approval_requires_acknowledgement(client, registered):
    t = registered["access_token"]
    fill_profile(client, t)
    uid = _uid(client, t)
    _grant_docs(uid)
    _add_doc(uid, "bank_document", "Bank Passbook", {"account_number_masked": "XXXX-XXXX-9876"}, "verified")

    bad = _draft(client, t, overrides={"portal_password": "secret"})
    assert bad.status_code == 422

    body = _draft(client, t, overrides={"district": "Pune", "address": "12 MG Road"}).json()
    by_key = {f["key"]: f for f in body["fields"]}
    assert by_key["district"]["value"] == "Pune"
    assert by_key["district"]["source"] == "user"
    assert by_key["district"]["confidence"] == "manual"
    assert by_key["account_number_masked"]["value"] == "XXXX-XXXX-9876"

    rejected = client.post(f"/v1/autofill/drafts/nsp-post-matric/approve",
                           json={"acknowledged": False}, headers=hdr(t))
    assert rejected.status_code == 400
    assert rejected.json()["error"]["code"] == "APPROVAL_REQUIRED"

    approved = client.post("/v1/autofill/drafts/nsp-post-matric/approve",
                           json={"acknowledged": True}, headers=hdr(t))
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved" and approved.json()["approved_at"]
    listed = client.get("/v1/autofill/drafts", headers=hdr(t)).json()
    assert listed["total"] == 1 and listed["items"][0]["status"] == "approved"
    with SessionLocal() as db:
        assert db.query(DocumentEvent).filter(DocumentEvent.event_type == "autofill_approved").count() == 1

    patched = client.patch("/v1/autofill/drafts/nsp-post-matric",
                           json={"overrides": {"district": "Mumbai"}}, headers=hdr(t)).json()
    assert patched["status"] == "draft"
    assert next(f for f in patched["fields"] if f["key"] == "district")["value"] == "Mumbai"


# ---------- isolation & lifecycle ----------

def test_drafts_are_owner_scoped_and_deletable(client, registered):
    t = registered["access_token"]
    other_res = client.post("/v1/auth/register", json={
        **VALID_USER, "email": "other.autofill@example.in", "mobile": "9123456785", "full_name": "Meera Iyer",
    })
    assert other_res.status_code == 201
    other = other_res.json()["access_token"]

    assert _draft(client, t).status_code == 200
    assert client.get("/v1/autofill/drafts/nsp-post-matric", headers=hdr(other)).status_code == 404
    assert client.patch("/v1/autofill/drafts/nsp-post-matric", json={"overrides": {}}, headers=hdr(other)).status_code == 404
    assert client.post("/v1/autofill/drafts/nsp-post-matric/approve", json={"acknowledged": True},
                       headers=hdr(other)).status_code == 404
    assert client.delete("/v1/autofill/drafts/nsp-post-matric", headers=hdr(other)).status_code == 404
    assert client.get("/v1/autofill/drafts", headers=hdr(other)).json()["total"] == 0

    res = client.delete("/v1/autofill/drafts/nsp-post-matric", headers=hdr(t))
    assert res.status_code == 200 and res.json()["deleted"] is True
    assert client.get("/v1/autofill/drafts/nsp-post-matric", headers=hdr(t)).status_code == 404
