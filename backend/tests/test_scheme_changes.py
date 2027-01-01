"""Phase 7 — Scheme Change Impact Detector tests (sample feed, personalisation, persistence, jobs)."""

from app.changes import jobs as change_jobs
from app.db import SessionLocal
from app.models import SchemeChangeNotification, VaultDocument
from tests.conftest import VALID_USER
from tests.test_schemes import fill_profile, grant, hdr


def _patch(client, token, path, body):
    res = client.patch(path, json=body, headers=hdr(token))
    assert res.status_code == 200, res.text
    return res.json()


def _register_second(client):
    res = client.post("/v1/auth/register", json={
        **VALID_USER, "email": "second.user@example.in", "mobile": "9123456782", "full_name": "Riya Nair",
    })
    assert res.status_code == 201, res.text
    return res.json()


# ---------- public sample feed ----------

def test_public_feed_is_clearly_simulated_and_structured(client):
    res = client.get("/v1/scheme-changes")
    assert res.status_code == 200
    body = res.json()
    assert body["simulated"] is True
    assert "SIMULATED" in body["notice"]
    assert body["total"] == len(body["items"]) == 4
    for update in body["items"]:
        assert update["simulated"] is True
        assert update["verificationStatus"] == "sample"
        assert update["sourceUrl"].startswith("https://")
        assert update["lastVerified"] and update["effectiveDate"]
        assert update["changeTypes"] and update["changes"]
        for change in update["changes"]:
            assert change["field"] and change["label"] and change["before"] and change["after"]
    assert client.get("/v1/scheme-changes/nope").status_code == 404
    detail = client.get("/v1/scheme-changes/demo-nsp-income-cap-2027").json()
    assert detail["schemeId"] == "nsp-post-matric"
    assert "SIMULATED" in detail["notice"]

    filtered = client.get("/v1/scheme-changes", params={"scheme_id": "nmmss", "change_type": "deadline"}).json()
    assert [u["id"] for u in filtered["items"]] == ["demo-nmmss-deadline-2027"]
    assert filtered["total"] == 1


def test_public_feed_contains_no_citizen_information(client, registered):
    fill_profile(client, registered["access_token"])
    client.get("/v1/scheme-changes/impact", headers=hdr(registered["access_token"]))
    blob = client.get("/v1/scheme-changes").text
    assert VALID_USER["email"] not in blob
    assert VALID_USER["full_name"] not in blob
    assert "240000" not in blob


# ---------- consent gating ----------

def test_impact_requires_auth_and_matching_consent(client, registered):
    assert client.get("/v1/scheme-changes/impact").status_code == 401
    assert client.post("/v1/scheme-changes/refresh").status_code == 401

    t = registered["access_token"]
    body = client.get("/v1/scheme-changes/impact", headers=hdr(t)).json()
    assert body["matchingEnabled"] is False
    assert body["items"] == [] and body["unreadCount"] == 0 and body["highCount"] == 0
    assert "consent" in body["notice"].lower()
    assert body["simulated"] is True

    grant(client, t, "portfolio_storage")
    body = client.post("/v1/scheme-changes/refresh", headers=hdr(t)).json()
    assert body["matchingEnabled"] is False and body["items"] == []

    with SessionLocal() as db:
        assert db.query(SchemeChangeNotification).count() == 0


# ---------- personalised impact ----------

def test_income_cap_change_produces_high_impact_for_affected_student(client, registered):
    t = registered["access_token"]
    fill_profile(client, t)
    # Student is between the old ₹2.5 lakh cap and the sample new ₹2 lakh cap.
    _patch(client, t, "/v1/portfolio/financial", {"annual_family_income": 220000})
    _patch(client, t, "/v1/portfolio/additional", {"category": "SC"})

    body = client.get("/v1/scheme-changes/impact", headers=hdr(t)).json()
    assert body["matchingEnabled"] is True
    assert body["unreadCount"] == len(body["items"]) >= 1
    assert body["simulated"] is True

    item = next(i for i in body["items"] if i["updateId"] == "demo-nsp-income-cap-2027")
    assert item["severity"] == "high"
    assert item["status"] == "unread"
    assert item["affected"] is True
    assert item["changes"][0]["before"] != item["changes"][0]["after"]
    reasons = " ".join(item["reasons"])
    assert "₹2,20,000" in reasons and "₹2,00,000" in reasons
    assert "income certificate" in reasons.lower()
    assert item["nextAction"] and item["officialUrl"].startswith("https://")
    assert item["sourceLabel"] and item["lastVerified"]
    assert "not eligibility decisions" in item["disclaimer"]


def test_saved_scheme_gets_preliminary_deadline_alert(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    grant(client, t, "scheme_matching")
    assert client.post("/v1/schemes/nmmss/save", headers=hdr(t)).status_code == 200

    body = client.get("/v1/scheme-changes/impact", headers=hdr(t)).json()
    item = next(i for i in body["items"] if i["updateId"] == "demo-nmmss-deadline-2027")
    assert item["severity"] in ("low", "medium")  # capped while portfolio is incomplete
    assert any("saved this scheme" in r.lower() for r in item["reasons"])
    assert any("28 Feb 2027" in r for r in item["reasons"])
    assert body["informationComplete"] is False and body["notice"]


def test_vault_document_status_changes_explanation_and_severity(client, registered):
    t = registered["access_token"]
    fill_profile(client, t)
    _patch(client, t, "/v1/portfolio/additional", {"category": "SC"})
    _patch(client, t, "/v1/portfolio/financial", {"annual_family_income": 180000})

    # A stored but expired income certificate is a stronger warning than a missing one.
    with SessionLocal() as db:
        from app.models import User
        uid = db.query(User).filter(User.email == VALID_USER["email"].lower()).one().id
        db.add(VaultDocument(
            user_id=uid,
            title="Old Income Certificate",
            category="income_certificate",
            original_filename="income.pdf",
            content_type="application/pdf",
            file_extension=".pdf",
            size_bytes=128,
            sha256="0" * 64,
            storage_path="unused.enc",
            verification_status="expired",
            ocr_status="unavailable",
            consent_ai_ocr=False,
        ))
        db.commit()

    body = client.post("/v1/scheme-changes/refresh", headers=hdr(t)).json()
    item = next(i for i in body["items"] if i["updateId"] == "demo-nsp-income-cap-2027")
    reasons = " ".join(item["reasons"])
    assert "Old Income Certificate" in reasons
    assert "expired" in reasons.lower()
    assert item["severity"] == "high"


# ---------- read/dismiss state & isolation ----------

def test_notification_read_dismiss_and_user_isolation(client, registered):
    t = registered["access_token"]
    other = _register_second(client)
    fill_profile(client, t)
    fill_profile(client, other["access_token"])

    body = client.get("/v1/scheme-changes/impact", headers=hdr(t)).json()
    assert body["unreadCount"] == len(body["items"]) >= 1
    nid = body["items"][0]["id"]

    # Another user cannot read or dismiss this notification.
    assert client.patch(f"/v1/scheme-changes/notifications/{nid}/read", headers=hdr(other["access_token"])).status_code == 404
    assert client.delete(f"/v1/scheme-changes/notifications/{nid}", headers=hdr(other["access_token"])).status_code == 404

    assert client.patch(f"/v1/scheme-changes/notifications/{nid}/read", headers=hdr(t)).json()["status"] == "read"
    after_read = client.post("/v1/scheme-changes/refresh", headers=hdr(t)).json()
    assert after_read["unreadCount"] == body["unreadCount"] - 1

    assert client.delete(f"/v1/scheme-changes/notifications/{nid}", headers=hdr(t)).json()["status"] == "dismissed"
    assert client.post("/v1/scheme-changes/refresh", headers=hdr(t)).json()["unreadCount"] == body["unreadCount"] - 1

    remaining = after_read["unreadCount"]
    assert client.post("/v1/scheme-changes/notifications/read-all", headers=hdr(t)).json()["updated"] == remaining
    assert client.get("/v1/scheme-changes/impact", headers=hdr(t)).json()["unreadCount"] == 0
    assert "not eligibility decisions" in client.get("/v1/scheme-changes/impact", headers=hdr(t)).json()["disclaimer"]


def test_irrelevant_user_receives_no_alerts(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    grant(client, t, "scheme_matching")
    grant(client, t, "sensitive_data")
    # Senior citizen with General category: none of the four sample updates is a good match.
    _patch(client, t, "/v1/portfolio/personal", {"date_of_birth": "1950-01-01"})
    _patch(client, t, "/v1/portfolio/education", {"education_level": "No formal education"})
    _patch(client, t, "/v1/portfolio/financial", {"annual_family_income": 900000, "income_certificate_status": "available"})
    _patch(client, t, "/v1/portfolio/family", {"other_dependents_count": 0})
    _patch(client, t, "/v1/portfolio/additional", {"category": "General"})
    body = client.get("/v1/scheme-changes/impact", headers=hdr(t)).json()
    assert body["items"] == [] and body["unreadCount"] == 0


# ---------- scheduled job ----------

def test_scheduled_job_only_scans_consented_users(client, registered):
    other = _register_second(client)
    fill_profile(client, registered["access_token"])
    # `other` has not consented to matching, so no alerts may be generated for them.

    result = change_jobs.run_once()
    assert result["users_checked"] == 2
    assert result["users_updated"] == 1
    with SessionLocal() as db:
        rows = db.query(SchemeChangeNotification).all()
        assert rows
        from app.models import User
        consented_id = db.query(User).filter(User.email == VALID_USER["email"].lower()).one().id
        assert all(r.user_id == consented_id for r in rows)

    # Idempotent: a second run does not duplicate rows or reset read state.
    t = registered["access_token"]
    client.post("/v1/scheme-changes/notifications/read-all", headers=hdr(t))
    assert change_jobs.run_once()["users_updated"] == 0
    assert client.get("/v1/scheme-changes/impact", headers=hdr(t)).json()["unreadCount"] == 0
