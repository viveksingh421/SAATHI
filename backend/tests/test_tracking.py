"""Phase 12 / Feature 5 — simulated application & payment tracker tests."""

from datetime import date, timedelta

from app.db import SessionLocal
from app.models import DocumentEvent
from tests.conftest import VALID_USER
from tests.test_schemes import hdr


def _case(**overrides):
    payload = {
        "scheme_id": "nsp-post-matric",
        "application_reference": "NSP-2026-MH-12345",
        "submitted_on": (date.today() - timedelta(days=30)).isoformat(),
        "stage": "under_review",
        "benefit_amount": "Up to ₹50,000",
        "notes": "Institution verification pending.",
    }
    payload.update(overrides)
    return payload


def _other_user(client):
    body = {**VALID_USER, "email": "tracker.other@example.in", "mobile": "9123456793", "full_name": "Riya Nair"}
    return client.post("/v1/auth/register", json=body).json()["access_token"]


def test_tracker_requires_auth_and_validates_input(client, registered):
    assert client.get("/v1/tracking/applications").status_code == 401
    assert client.post("/v1/tracking/applications", json=_case()).status_code == 401
    t = registered["access_token"]

    assert client.post("/v1/tracking/applications", json=_case(scheme_id="unknown"), headers=hdr(t)).status_code == 404
    assert client.post("/v1/tracking/applications", json=_case(stage="bogus"), headers=hdr(t)).status_code == 422
    assert client.post("/v1/tracking/applications", json=_case(submitted_on=(date.today() + timedelta(days=1)).isoformat()), headers=hdr(t)).status_code == 422
    assert client.post("/v1/tracking/applications", json=_case(notes="My OTP is 123456"), headers=hdr(t)).status_code == 422


def test_tracked_application_crud_and_reminder_integration(client, registered):
    t = registered["access_token"]
    created = client.post("/v1/tracking/applications", json=_case(), headers=hdr(t))
    assert created.status_code == 200, created.text
    app = created.json()
    assert app["simulated"] is True and "entered by you" in app["notice"]
    assert app["stageLabel"] == "Under review" and app["progress"] == 40
    assert app["officialUrl"].startswith("https://")

    # Adding a tracked application feeds the Feature 3 reminder engine.
    reminders = client.get("/v1/reminders", headers=hdr(t)).json()["items"]
    assert any(r["schemeId"] == "nsp-post-matric" for r in reminders)

    fetched = client.get(f"/v1/tracking/applications/{app['id']}", headers=hdr(t))
    assert fetched.status_code == 200 and fetched.json()["applicationReference"] == "NSP-2026-MH-12345"

    updated = client.patch(
        f"/v1/tracking/applications/{app['id']}", json={"stage": "payment_processing"}, headers=hdr(t)
    ).json()
    assert updated["progress"] == 80 and updated["stage"] == "payment_processing"
    assert client.get("/v1/tracking/applications", headers=hdr(t)).json()["total"] == 1

    assert client.delete(f"/v1/tracking/applications/{app['id']}", headers=hdr(t)).json()["deleted"] is True
    assert client.get(f"/v1/tracking/applications/{app['id']}", headers=hdr(t)).status_code == 404

    with SessionLocal() as db:
        events = [e.event_type for e in db.query(DocumentEvent).all()]
        assert "tracked_app_created" in events and "tracked_app_updated" in events and "tracked_app_deleted" in events


def test_payment_entries_require_simulated_acknowledgement(client, registered):
    t = registered["access_token"]
    app = client.post("/v1/tracking/applications", json=_case(), headers=hdr(t)).json()
    payload = {
        "scheme_id": "nsp-post-matric",
        "application_id": app["id"],
        "amount_inr": 5000,
        "paid_on": date.today().isoformat(),
        "reference": "DEMO-REF-42",
    }

    denied = client.post("/v1/tracking/payments", json=payload, headers=hdr(t))
    assert denied.status_code == 400 and denied.json()["error"]["code"] == "APPROVAL_REQUIRED"

    created = client.post("/v1/tracking/payments", json={**payload, "acknowledged_simulated": True}, headers=hdr(t))
    assert created.status_code == 200, created.text
    entry = created.json()
    assert entry["isVerified"] is False and entry["simulated"] is True
    assert "not a verified bank credit" in entry["notice"]
    assert client.get("/v1/tracking/payments", headers=hdr(t)).json()["total"] == 1

    bad = client.post(
        "/v1/tracking/payments",
        json={**payload, "acknowledged_simulated": True, "note": "banking pin 1234"},
        headers=hdr(t),
    )
    assert bad.status_code == 422

    assert client.delete(f"/v1/tracking/payments/{entry['id']}", headers=hdr(t)).json()["deleted"] is True


def test_owner_isolation(client, registered):
    t = registered["access_token"]
    other = _other_user(client)
    app = client.post("/v1/tracking/applications", json=_case(), headers=hdr(t)).json()
    aid = app["id"]

    assert client.get("/v1/tracking/applications", headers=hdr(other)).json()["total"] == 0
    assert client.get(f"/v1/tracking/applications/{aid}", headers=hdr(other)).status_code == 404
    assert client.patch(f"/v1/tracking/applications/{aid}", json={"stage": "approved"}, headers=hdr(other)).status_code == 404
    assert client.delete(f"/v1/tracking/applications/{aid}", headers=hdr(other)).status_code == 404

    payment = client.post(
        "/v1/tracking/payments",
        json={"scheme_id": "nsp-post-matric", "application_id": aid, "amount_inr": 1000,
              "paid_on": date.today().isoformat(), "acknowledged_simulated": True},
        headers=hdr(t),
    ).json()
    assert client.delete(f"/v1/tracking/payments/{payment['id']}", headers=hdr(other)).status_code == 404
