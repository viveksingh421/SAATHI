"""Phase 11 / Feature 3 — smart reminders tests."""

from datetime import date, timedelta

from app.db import SessionLocal
from app.models import DocumentEvent
from tests.conftest import VALID_USER
from tests.test_documents import income_pdf, upload
from tests.test_schemes import hdr


def _second_user(client):
    body = {**VALID_USER, "email": "reminder.other@example.in", "mobile": "9123456792", "full_name": "Riya Nair"}
    return client.post("/v1/auth/register", json=body).json()


def test_reminders_require_auth_and_are_labelled(client, registered):
    assert client.get("/v1/reminders").status_code == 401
    assert client.post("/v1/reminders/refresh").status_code == 401

    body = client.get("/v1/reminders", headers=hdr(registered["access_token"])).json()
    assert body["simulated"] is True
    assert "not from live government portals" in body["notice"]
    assert body["disclaimer"]
    assert body["items"] == [] and body["unreadCount"] == 0


def test_saved_scheme_creates_deadline_renewal_and_missing_doc_reminders(client, registered):
    t = registered["access_token"]
    assert client.post("/v1/schemes/nsp-post-matric/save", headers=hdr(t)).status_code == 200

    refreshed = client.post("/v1/reminders/refresh", headers=hdr(t)).json()
    kinds = {item["kind"] for item in refreshed["items"]}
    assert "deadline" in kinds and "renewal" in kinds and "missing_document" in kinds
    assert refreshed["refresh"]["created"] >= 3

    deadline = next(i for i in refreshed["items"] if i["kind"] == "deadline")
    assert deadline["schemeId"] == "nsp-post-matric"
    assert deadline["indicative"] is True and deadline["severity"] in ("high", "medium")
    assert "indicative" in deadline["body"].lower()
    assert deadline["actionRoute"] == "SchemeDetail"

    missing = next(i for i in refreshed["items"] if i["kind"] == "missing_document")
    assert "not an official deficiency notice" in missing["body"].lower()
    assert missing["actionRoute"] == "DocumentChecker"

    # Idempotent: a second sweep creates nothing new.
    again = client.post("/v1/reminders/refresh", headers=hdr(t)).json()
    assert again["refresh"]["created"] == 0
    assert len(again["items"]) == len(refreshed["items"])


def test_expiring_vault_document_generates_reminder(client, registered, tmp_path, monkeypatch):
    from app.config import get_settings
    monkeypatch.setattr(get_settings(), "document_storage_dir", str(tmp_path / "reminder-vault"))
    t = registered["access_token"]

    soon = (date.today() + timedelta(days=10)).isoformat()
    res = upload(
        client, t, income_pdf(expiry_days=200), "income.pdf", "application/pdf",
        "income_certificate", **{"user_declared_expiry": soon},
    )
    assert res.status_code == 201, res.text
    doc_id = res.json()["id"]

    body = client.post("/v1/reminders/refresh", headers=hdr(t)).json()
    expiry = next((i for i in body["items"] if i["kind"] == "document_expiry"), None)
    assert expiry is not None
    assert expiry["documentId"] == doc_id and expiry["indicative"] is False
    assert "expiring" in expiry["title"].lower()
    assert expiry["actionRoute"] == "DocumentDetail"


def test_read_dismiss_and_owner_isolation(client, registered):
    t = registered["access_token"]
    other = _second_user(client)["access_token"]
    client.post("/v1/schemes/nsp-post-matric/save", headers=hdr(t))
    items = client.post("/v1/reminders/refresh", headers=hdr(t)).json()["items"]
    rid = items[0]["id"]

    assert client.get("/v1/reminders", headers=hdr(other)).json()["total"] == 0
    assert client.patch(f"/v1/reminders/{rid}/read", headers=hdr(other)).status_code == 404
    assert client.delete(f"/v1/reminders/{rid}", headers=hdr(other)).status_code == 404

    assert client.patch(f"/v1/reminders/{rid}/read", headers=hdr(t)).json()["read"] is True
    assert client.post("/v1/reminders/read-all", headers=hdr(t)).json()["updated"] >= 1
    unread = client.get("/v1/reminders", headers=hdr(t)).json()["unreadCount"]
    assert unread == 0

    assert client.delete(f"/v1/reminders/{rid}", headers=hdr(t)).json()["dismissed"] is True
    assert client.patch(f"/v1/reminders/{rid}/read", headers=hdr(t)).status_code == 404
    assert rid not in [i["id"] for i in client.get("/v1/reminders", headers=hdr(t)).json()["items"]]

    with SessionLocal() as db:
        assert db.query(DocumentEvent).filter(DocumentEvent.event_type == "reminder_dismissed").count() == 1


def test_notification_preferences_gate_reminders(client, registered):
    t = registered["access_token"]
    client.post("/v1/schemes/nsp-post-matric/save", headers=hdr(t))
    client.post("/v1/reminders/refresh", headers=hdr(t))
    assert client.get("/v1/reminders/preferences", headers=hdr(t)).json()["items"]["deadlines"] is True

    for key in ("deadlines", "documents"):
        res = client.patch("/v1/reminders/preferences", json={"key": key, "enabled": False}, headers=hdr(t))
        assert res.status_code == 200 and res.json()["items"][key] is False
    assert client.patch("/v1/reminders/preferences", json={"key": "nope", "enabled": False}, headers=hdr(t)).status_code == 422

    result = client.post("/v1/reminders/refresh", headers=hdr(t)).json()
    assert result["items"] == []
    assert result["refresh"]["removed"] >= 3

    client.patch("/v1/reminders/preferences", json={"key": "deadlines", "enabled": True}, headers=hdr(t))
    restored = client.post("/v1/reminders/refresh", headers=hdr(t)).json()
    assert any(i["kind"] == "deadline" for i in restored["items"])
    assert not any(i["kind"] == "missing_document" for i in restored["items"])
