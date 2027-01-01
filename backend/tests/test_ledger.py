"""Phase 13 / Feature 6 — local SIMULATED hash-chained payment ledger tests."""

from datetime import date

from app.blockchain.service import GENESIS_HASH
from app.db import SessionLocal
from app.models import DocumentEvent, LedgerEvent
from tests.conftest import VALID_USER
from tests.test_schemes import hdr


def _event(**overrides):
    payload = {
        "scheme_id": "nsp-post-matric",
        "amount_inr": 5000,
        "event_date": date.today().isoformat(),
        "reference": "BANK-REF-9981",
        "acknowledged_simulated": True,
    }
    payload.update(overrides)
    return payload


def _other_user(client):
    body = {**VALID_USER, "email": "ledger.other@example.in", "mobile": "9123456794", "full_name": "Riya Nair"}
    return client.post("/v1/auth/register", json=body).json()["access_token"]


def test_ledger_requires_auth_and_confirmation(client, registered):
    assert client.get("/v1/payments/ledger").status_code == 401
    assert client.post("/v1/payments/ledger/events", json=_event()).status_code == 401
    t = registered["access_token"]

    assert client.post("/v1/payments/ledger/events", json=_event(acknowledged_simulated=False), headers=hdr(t)).status_code == 400
    assert client.post("/v1/payments/ledger/events", json=_event(scheme_id="unknown"), headers=hdr(t)).status_code == 404
    assert client.post("/v1/payments/ledger/events", json=_event(reference="my banking pin 1234"), headers=hdr(t)).status_code == 422
    assert client.post("/v1/payments/ledger/events", json=_event(event_date="2099-01-01"), headers=hdr(t)).status_code == 422


def test_append_chain_links_hashes_and_hides_raw_reference(client, registered):
    t = registered["access_token"]
    first = client.post("/v1/payments/ledger/events", json=_event(), headers=hdr(t))
    assert first.status_code == 200, first.text
    e1 = first.json()["event"]
    assert e1["sequence"] == 1 and e1["prevHash"] == GENESIS_HASH
    assert len(e1["hash"]) == 64 and len(e1["referenceHash"]) == 64
    assert "BANK-REF-9981" not in str(first.json()["items"])
    assert first.json()["mode"] == "local_hash_chain" and first.json()["simulated"] is True
    assert "not to a public blockchain" in first.json()["notice"]
    assert "no personal documents" in first.json()["disclaimer"].lower()

    second = client.post("/v1/payments/ledger/events", json=_event(amount_inr=7500, reference=None), headers=hdr(t))
    e2 = second.json()["event"]
    assert e2["sequence"] == 2 and e2["prevHash"] == e1["hash"]
    assert second.json()["integrity"]["valid"] is True and second.json()["integrity"]["count"] == 2

    listed = client.get("/v1/payments/ledger", headers=hdr(t)).json()
    assert listed["total"] == 2 and listed["chainLength"] == 2
    assert client.get("/v1/payments/ledger/verify", headers=hdr(t)).json()["valid"] is True

    with SessionLocal() as db:
        assert db.query(DocumentEvent).filter(DocumentEvent.event_type == "ledger_event_recorded").count() == 2


def test_tampering_is_detected(client, registered):
    t = registered["access_token"]
    client.post("/v1/payments/ledger/events", json=_event(), headers=hdr(t))
    with SessionLocal() as db:
        row = db.query(LedgerEvent).filter(LedgerEvent.sequence == 1).one()
        row.amount_inr = 999999
        db.commit()

    verify = client.get("/v1/payments/ledger/verify", headers=hdr(t)).json()
    assert verify["valid"] is False and verify["brokenAtSequence"] == 1
    assert client.get("/v1/payments/ledger", headers=hdr(t)).json()["integrity"]["valid"] is False


def test_chain_is_shared_but_each_user_sees_only_own_events(client, registered):
    t = registered["access_token"]
    other = _other_user(client)
    client.post("/v1/payments/ledger/events", json=_event(), headers=hdr(t))
    client.post("/v1/payments/ledger/events", json=_event(amount_inr=1200), headers=hdr(other))

    mine = client.get("/v1/payments/ledger", headers=hdr(t)).json()
    theirs = client.get("/v1/payments/ledger", headers=hdr(other)).json()
    assert mine["total"] == 1 and theirs["total"] == 1
    assert mine["chainLength"] == 2 and mine["integrity"]["valid"] is True
    assert mine["items"][0]["sequence"] != theirs["items"][0]["sequence"]
