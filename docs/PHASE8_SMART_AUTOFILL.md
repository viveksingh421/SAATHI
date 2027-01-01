# Phase 8 — Smart Autofill for Sample Application Drafts

Completes **Feature 8 (Secure Document Vault and Smart Autofill)** on top of the Phase 6
encrypted vault: consent-based reuse of verified portfolio and document details to prepare a
**reviewable sample application draft** for a scheme.

> **Demo honesty:** Drafts are labelled `simulated: true` ("SIMULATED SAMPLE DRAFT"). Scheme
> Saathi never submits applications, documents or payments to a government portal. Approval
> only records the citizen's own acknowledgement after reviewing every field.

## What was built

### Backend (`backend/app/autofill/`)
| File | Responsibility |
|---|---|
| `schemas.py` | Strict input/output contracts: `DraftIn` (`scheme_id`, `consent_autofill`, `overrides`), `OverridesIn`, `ApproveIn` (`acknowledged`), `DraftOut` with per-field provenance and summary, `DraftListItemOut`. |
| `service.py` | Scheme-aware field selection, consent-gated source resolution, provenance/confidence, document readiness checklist, draft persistence, override edits, review approval, owner-scoped deletion. |
| `router.py` | `/v1/autofill` REST endpoints. |

`ApplicationDraft` in `backend/app/models.py` stores one draft per `(user_id, scheme_id)`
with `overrides_json`, `status` (`draft` | `approved`), consent timestamp and approval timestamp.
Tables are created via `Base.metadata.create_all` on startup (same strategy as Phases 1–7).

### Field resolution & privacy
- `consent_autofill: true` is required on every draft generation; otherwise `403 CONSENT_REQUIRED`.
- Portfolio values require `portfolio_storage` consent; category/disability require `sensitive_data`;
  vault rows require `document_storage`. Only the authenticated user's own rows are read.
- **Source priority:** user override → consented portfolio → **verified** OCR field from the vault →
  empty with an explanation. Expired, `needs_attention` or unreadable documents are **never**
  auto-populated: the field is left blank with a warning naming the document and its status.
- Only already-masked numbers (`XXXX-XXXX-1234`) are copied from identity/bank documents.
  No full account numbers, OTPs, portal passwords or banking PINs are requested or stored.
- Every field carries `source` (`portfolio` | `document` | `user` | `empty`), `source_detail`,
  `confidence` (`verified` | `attention` | `manual`) and an optional plain-language `reason`.
- Approval requires `acknowledged: true` (`400 APPROVAL_REQUIRED` otherwise) and writes an
  `autofill_approved` audit event (`document_events`, no field values). Editing an approved draft
  resets it to `draft` so the citizen must re-review.

### API (authenticated, owner-scoped)
| Method | Path | Purpose |
|---|---|---|
| GET | `/v1/autofill/drafts` | List the user's sample drafts |
| POST | `/v1/autofill/drafts` | Generate/refresh a draft (`consent_autofill: true`, optional `overrides`) |
| GET | `/v1/autofill/drafts/{scheme_id}` | Fetch the draft recomputed from current sources |
| PATCH | `/v1/autofill/drafts/{scheme_id}` | Save user-entered overrides |
| POST | `/v1/autofill/drafts/{scheme_id}/approve` | Record reviewed approval (`acknowledged: true`) |
| DELETE | `/v1/autofill/drafts/{scheme_id}` | Delete the draft (portfolio/vault untouched) |

### Mobile (`src/`)
- `services/autofillApi.ts`, `services/endpoints.ts` — typed client.
- `screens/main/ApplicationAutofillScreen.tsx` — **Prepare application**: scheme picker, explicit
  autofill consent checkbox, SIMULATED banner, per-field editable inputs with provenance badges,
  "Save my edits", "Refresh from sources", document readiness summary deep-linking to the
  pre-submission checklist, official portal link, explicit approval confirmation dialog, and
  draft deletion.
- Entry points: **Scheme Detail** ("Prepare application with smart autofill"), **Document Checker**
  ("Prepare sample application with autofill"), and **Document Vault** ("Prepare an application
  with smart autofill").
- Fixed stale FAQ copy in `HelpAndSupportScreen` that claimed no storage backend was connected.

## Verification
```bash
cd backend && python -m pytest tests/test_autofill.py -q   # 6 new tests
cd backend && python -m pytest -q                           # 140 total
cd .. && npm run typecheck
```

## Demo journey (Feature 8)
1. Complete your portfolio (consent to store + sensitive details) and upload a verified Aadhaar
   or income certificate in the encrypted vault.
2. Open a scheme (e.g. Post-Matric Scholarship (SC)) → **Prepare application with smart autofill**.
3. Tick the autofill consent and press **Prepare sample draft**.
4. Review pre-filled fields with source badges ("My Portfolio", "Doc · Aadhaar Card"), edit any
   field and save; check document readiness and the official portal link.
5. Press **Approve my reviewed draft** and confirm the acknowledgement dialog — nothing is submitted.

## Limitations
- Supports the curated `data/schemes.json` catalogue and a common citizen field set; it is not a
  parser for official government form schemas or live portal submission.
- OCR extraction is conservative: scanned PDFs without a text layer need JPG/PNG photo uploads,
  and unreadable/expired documents are never used to autofill values.
