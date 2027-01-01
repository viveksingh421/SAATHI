# Phase 13 — Payment History Demo / Local Hash Chain (Feature 6)

A working, tamper-evident **local SHA-256 hash chain** demonstrating blockchain-style payment
history without a public chain.

## Why a local demo instead of Polygon / Hyperledger
- Real public or permissioned chains require infrastructure, wallets/keys and gas; no keys are
  hardcoded in this app.
- Public ledgers cannot be edited or deleted, so publishing even hashes tied to personal
  payment data is a privacy risk. The master prompt explicitly forbids putting documents or
  bank details on a public chain.
- `BLOCKCHAIN_MODE=local_demo` is the only implemented mode; any other value fails closed with
  `503 BLOCKCHAIN_UNAVAILABLE` rather than pretending a chain exists.

## Privacy & honesty rules
- Chain payload contains **only**: sequence, `scheme_id`, `amount_inr`, `event_date`, and
  `reference_hash` (one-way SHA-256 of an optional non-secret reference). No documents, bank
  account numbers, Aadhaar numbers, OTPs, PINs or free-text notes are written to the chain.
- Append-only: no edit or delete endpoints. `GET /verify` recomputes every hash and linkage
  and reports `brokenAtSequence` if any row is altered in the database.
- Every response carries `simulated: true`, `mode: "local_hash_chain"`, a notice that this is
  **not a public blockchain and not proof of a bank credit**, and a privacy disclaimer.
- Appending requires `acknowledged_simulated: true` and writes a `ledger_event_recorded` audit
  event. Each user sees only their own chain entries, while integrity verification covers the
  whole chain.

## API
| Method | Path | Purpose |
|---|---|---|
| GET | `/v1/payments/ledger` | Own events, chain length, integrity result, notice/disclaimer |
| GET | `/v1/payments/ledger/verify` | Recompute chain hashes (`valid`, `count`, `brokenAtSequence`) |
| POST | `/v1/payments/ledger/events` | Append a confirmed simulated event |

## Mobile
- `src/services/ledgerApi.ts`, `PaymentLedgerScreen.tsx`.
- Two tabs: **Simulated chain** (integrity badge, append form with acknowledgement checkbox,
  sequence/hash/prev-hash/reference-hash display) and **My entries** (self-reported Feature 5
  payment entries, marked `UNVERIFIED DEMO`, deletable).
- Entry points: **My Applications**, **Home** (recent payments card), **Application Detail**,
  **Help & Support**.

## Verification
```bash
cd backend && python -m pytest tests/test_ledger.py -q   # 4 new tests (incl. tamper detection)
cd .. && npm run typecheck
```

## Demo journey
1. Open **My Applications → Open payment history**.
2. Choose a scheme, enter an amount and date, tick the simulated acknowledgement, and press
   **Append to demo chain**. Repeat once to see `prevHash` link to the first event's `hash`.
3. Check the **Chain intact** badge and the truncated hash fields. If a row is altered directly
   in the database (as in `test_tampering_is_detected`), verification reports **Tamper detected**.
