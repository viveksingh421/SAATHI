"""Phase 10 / Feature 10 — delay detection and grievance draft tests."""

from datetime import date, timedelta

from app.db import SessionLocal
from app.models import DocumentEvent
from tests.conftest import VALID_USER
from tests.test_schemes import hdr


def _case(**overrides):
    case = {
        "scheme_id": "nsp-post-matric",
        "application_reference": "NSP-2026-MH-12345",
        "submitted_on": (date.today() - timedelta(days=80)).isoformat(),
        "stage": "under_review",
    }
    case.update(overrides)
    return case


def _check(client, token, **overrides):
    return client.post("/v1/grievance/check-delay", json=_case(**overrides), headers=hdr(token))


def _draft(client, token, draft_type="follow_up", **case_overrides):
    return client.post("/v1/grievance/drafts", json={
        "case": _case(**case_overrides),
        "draft_type": draft_type,
        "citizen_name": VALID_USER["full_name"],
        "extra_details": "Institution verification has not moved since December.",
    }, headers=hdr(token))


# ---------- public timelines & channels ----------

def test_sample_timelines_and_channels_are_labelled(client):
    res = client.get("/v1/grievance/timelines")
    assert res.status_code == 200
    body = res.json()
    assert body["simulated"] is True and "SIMULATED" in body["notice"]
    assert len(body["items"]) >= 20
    for item in body["items"]:
        assert item["sampleExpectedDays"] > 0
        assert item["officialUrl"].startswith("https://")
        assert item["simulated"] is True

    channels = client.get("/v1/grievance/channels", params={"scheme_id": "nsp-post-matric"}).json()["items"]
    assert channels and all(c["url"].startswith("https://") for c in channels)


# ---------- auth & validation ----------

def test_delay_endpoints_require_auth_and_valid_input(client, registered):
    assert client.post("/v1/grievance/check-delay", json=_case()).status_code == 401
    assert client.get("/v1/grievance/drafts").status_code == 401
    t = registered["access_token"]

    assert _check(client, t, submitted_on=(date.today() + timedelta(days=2)).isoformat()).status_code == 422
    assert _check(client, t, stage="not_a_stage").status_code == 422
    assert _check(client, t, scheme_id="unknown-scheme").status_code == 404
    assert _check(client, t, official_expected_days=0).status_code == 422


# ---------- delay assessment ----------

def test_sample_timeline_flags_possible_delay_without_official_claim(client, registered):
    t = registered["access_token"]
    body = _check(client, t).json()
    assert body["status"] == "delayed_against_timeline"
    assert body["basis"] == "sample_indicative"
    assert body["simulated"] is True and "SIMULATED" in (body["notice"] or "")
    assert body["isOfficialFinding"] is False
    assert body["daysElapsed"] == 80 and body["expectedDays"] == 45
    assert body["daysOverdue"] == 35
    assert body["expectedBy"]
    assert "not an official finding" in body["explanation"].lower()
    assert body["suggestedAction"] and body["channels"] and body["disclaimer"]


def test_user_supplied_official_timeline_overrides_sample(client, registered):
    t = registered["access_token"]
    body = _check(client, t, official_expected_days=90,
                  official_source_note="Acknowledgement slip says 90 days").json()
    assert body["status"] == "within_expected"
    assert body["basis"] == "user_supplied_official"
    assert body["simulated"] is False
    assert body["expectedDays"] == 90 and body["daysOverdue"] == 0
    assert "90" in body["explanation"]


def test_terminal_stage_is_not_treated_as_delayed(client, registered):
    t = registered["access_token"]
    for stage in ("approved", "payment_completed", "rejected"):
        body = _check(client, t, stage=stage).json()
        assert body["status"] == "closed"
        assert body["expectedDays"] is None
        assert "not applicable" in body["explanation"].lower()


# ---------- draft generation & approval ----------

def test_generates_follow_up_and_grievance_drafts(client, registered):
    t = registered["access_token"]
    follow = _draft(client, t, "follow_up").json()
    assert follow["draftType"] == "follow_up"
    assert follow["approvalRequired"] is True and follow["submitted"] is False
    assert follow["status"] == "draft"
    assert "NSP-2026-MH-12345" in follow["subject"] and "Status enquiry" in follow["subject"]
    assert VALID_USER["full_name"] in follow["body"]
    assert "Institution verification has not moved" in follow["body"]
    assert "[Your contact details]" in follow["body"]
    assert "I will submit it myself" in follow["body"]
    assert follow["assessment"]["status"] == "delayed_against_timeline"
    assert follow["channels"] and follow["disclaimer"]

    grievance = _draft(client, t, "grievance").json()
    assert grievance["id"] != follow["id"]
    assert "Grievance regarding pending" in grievance["subject"]
    assert "written reason" in grievance["body"]


def test_drafts_never_accept_secrets(client, registered):
    t = registered["access_token"]
    res = client.post("/v1/grievance/drafts", json={
        "case": _case(),
        "draft_type": "grievance",
        "extra_details": "My OTP is 123456",
    }, headers=hdr(t))
    assert res.status_code == 422
    assert "otp" in res.json()["error"]["message"].lower()


def test_draft_edit_approval_audit_and_owner_isolation(client, registered):
    t = registered["access_token"]
    other = client.post("/v1/auth/register", json={
        **VALID_USER, "email": "other.grievance@example.in", "mobile": "9123456791", "full_name": "Riya Nair",
    }).json()["access_token"]

    draft = _draft(client, t, "grievance").json()
    did = draft["id"]
    assert client.get("/v1/grievance/drafts", headers=hdr(other)).json()["total"] == 0
    assert client.get(f"/v1/grievance/drafts/{did}", headers=hdr(other)).status_code == 404
    assert client.patch(f"/v1/grievance/drafts/{did}", json={"subject": "Edited subject"},
                        headers=hdr(other)).status_code == 404
    assert client.post(f"/v1/grievance/drafts/{did}/approve", json={"acknowledged": True},
                       headers=hdr(other)).status_code == 404
    assert client.delete(f"/v1/grievance/drafts/{did}", headers=hdr(other)).status_code == 404

    denied = client.post(f"/v1/grievance/drafts/{did}/approve", json={"acknowledged": False}, headers=hdr(t))
    assert denied.status_code == 400 and denied.json()["error"]["code"] == "APPROVAL_REQUIRED"

    approved = client.post(f"/v1/grievance/drafts/{did}/approve", json={"acknowledged": True}, headers=hdr(t)).json()
    assert approved["status"] == "approved" and approved["approvedAt"] and approved["submitted"] is False
    with SessionLocal() as db:
        assert db.query(DocumentEvent).filter(DocumentEvent.event_type == "grievance_approved").count() == 1

    edited = client.patch(f"/v1/grievance/drafts/{did}", json={"subject": "Updated grievance subject"},
                          headers=hdr(t)).json()
    assert edited["status"] == "draft" and edited["approvedAt"] is None
    assert edited["subject"] == "Updated grievance subject"

    _draft(client, t, "follow_up")
    assert client.get("/v1/grievance/drafts", headers=hdr(t)).json()["total"] == 2
    assert client.delete(f"/v1/grievance/drafts/{did}", headers=hdr(t)).json()["deleted"] is True
    assert client.get(f"/v1/grievance/drafts/{did}", headers=hdr(t)).status_code == 404
