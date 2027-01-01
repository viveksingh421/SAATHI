"""Append-only SIMULATED local hash chain for payment-history demonstration.

Why local instead of Polygon / Hyperledger:
- Real public/permissioned chains need infrastructure, keys and gas, and nothing on a
  public chain can be edited or deleted. Publishing even a hash of personal payment data
  carries privacy risk.
- This demo stores a tamper-evident SHA-256 hash chain in the application database with
  ONLY non-sensitive fields (scheme id, amount, date, SHA-256 of an optional reference).
  No documents, bank details, account numbers, Aadhaar numbers, OTPs or free-text notes
  are written to the chain.
- It is explicitly labelled as a local demonstration, never proof of a bank credit or
  an official government payment.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..documents import service as document_service
from ..errors import ApiException
from ..models import LedgerEvent, User
from ..schemes import catalogue
from ..tracking.schemas import FORBIDDEN_SECRET_WORDS
from .schemas import LedgerEventIn

GENESIS_HASH = "0" * 64
MODE = "local_hash_chain"

NOTICE = (
    "SIMULATED LOCAL LEDGER DEMO: entries are appended to a local SHA-256 hash chain, not "
    "to a public blockchain. They are self-reported demo records, not proof of a bank credit "
    "or an official DBT payment."
)

DISCLAIMER = (
    "No personal documents, bank account details, Aadhaar numbers or free-text notes are "
    "stored on the chain — only a scheme id, amount, date and a one-way hash of an optional "
    "reference. Tamper evidence comes from hash linkage, not from a government or bank signature."
)


def _canonical(payload: dict) -> str:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def compute_hash(prev_hash: str, payload: dict) -> str:
    return hashlib.sha256(f"{prev_hash}|{_canonical(payload)}".encode("utf-8")).hexdigest()


def _require_mode() -> None:
    mode = get_settings().blockchain_mode.strip().lower()
    if mode != "local_demo":
        raise ApiException(
            503, "BLOCKCHAIN_UNAVAILABLE",
            "Only the local simulated hash-chain demo is available in this build.",
        )


def verify_chain(db: Session) -> dict:
    rows = list(db.scalars(select(LedgerEvent).order_by(LedgerEvent.sequence.asc())).all())
    expected_prev = GENESIS_HASH
    broken_at: int | None = None
    for expected_seq, row in enumerate(rows, start=1):
        payload = {
            "sequence": row.sequence,
            "scheme_id": row.scheme_id,
            "amount_inr": row.amount_inr,
            "event_date": row.event_date.isoformat(),
            "reference_hash": row.reference_hash,
        }
        if (row.sequence != expected_seq or row.prev_hash != expected_prev
                or compute_hash(row.prev_hash, payload) != row.hash):
            broken_at = expected_seq
            break
        expected_prev = row.hash
    return {
        "valid": broken_at is None,
        "count": len(rows),
        "brokenAtSequence": broken_at,
        "mode": MODE,
        "simulated": True,
        "notice": NOTICE,
        "disclaimer": DISCLAIMER,
    }


def serialize(row: LedgerEvent, integrity: dict) -> dict:
    return {
        "id": row.id,
        "sequence": row.sequence,
        "schemeId": row.scheme_id,
        "amountInr": row.amount_inr,
        "eventDate": row.event_date.isoformat(),
        "referenceHash": row.reference_hash,
        "prevHash": row.prev_hash,
        "hash": row.hash,
        "createdAt": row.created_at.isoformat() if row.created_at else None,
        "simulated": True,
        "chainValid": integrity["valid"],
    }


def list_events(db: Session, user: User) -> dict:
    integrity = verify_chain(db)
    rows = list(db.scalars(
        select(LedgerEvent).where(LedgerEvent.user_id == user.id).order_by(LedgerEvent.sequence.desc())
    ).all())
    return {
        "items": [serialize(r, integrity) for r in rows],
        "total": len(rows),
        "chainLength": integrity["count"],
        "integrity": integrity,
        "simulated": True,
        "mode": MODE,
        "notice": NOTICE,
        "disclaimer": DISCLAIMER,
    }


def append_event(db: Session, user: User, body: LedgerEventIn) -> dict:
    _require_mode()
    if not body.acknowledged_simulated:
        raise ApiException(
            400, "APPROVAL_REQUIRED",
            "Please acknowledge that this is a simulated local demo entry before adding it to the chain.",
        )
    scheme = catalogue.get_scheme(body.scheme_id)
    if scheme is None:
        raise ApiException(404, "SCHEME_NOT_FOUND", "Scheme not found.")
    reference = (body.reference or "").strip().lower()
    if any(word in reference for word in FORBIDDEN_SECRET_WORDS):
        raise ApiException(
            422, "VALIDATION_ERROR",
            "Please remove OTPs, passwords, banking PINs or Aadhaar numbers. Scheme Saathi never needs them.",
        )
    reference_hash = hashlib.sha256(
        (reference or "no-reference").encode("utf-8")
    ).hexdigest()

    last = db.scalar(select(LedgerEvent).order_by(LedgerEvent.sequence.desc()).limit(1))
    sequence = 1 if last is None else last.sequence + 1
    prev_hash = GENESIS_HASH if last is None else last.hash
    payload = {
        "sequence": sequence,
        "scheme_id": body.scheme_id,
        "amount_inr": body.amount_inr,
        "event_date": body.event_date.isoformat(),
        "reference_hash": reference_hash,
    }
    row = LedgerEvent(
        sequence=sequence,
        user_id=user.id,
        scheme_id=body.scheme_id,
        amount_inr=body.amount_inr,
        event_date=body.event_date,
        reference_hash=reference_hash,
        prev_hash=prev_hash,
        hash=compute_hash(prev_hash, payload),
        created_at=datetime.now(timezone.utc),
    )
    db.add(row)
    document_service.record_event(
        db, user.id, None, "ledger_event_recorded",
        f"Appended simulated ledger event #{sequence} for {body.scheme_id}",
    )
    db.commit()
    db.refresh(row)
    result = list_events(db, user)
    return {
        "event": serialize(row, result["integrity"]),
        "integrity": result["integrity"],
        "items": result["items"],
        "total": result["total"],
        "chainLength": result["chainLength"],
        "simulated": True,
        "mode": MODE,
        "notice": NOTICE,
        "disclaimer": DISCLAIMER,
    }
