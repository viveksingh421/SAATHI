# Phase 9 — AI-Powered Rejection Analysis

Feature 9: help citizens understand a rejection reason or notice, identify likely fixable mistakes,
suggest corrective actions, generate a document checklist and point to official assistance — while
strictly separating **confirmed reasons** from **AI-generated possibilities**.

> **Demo honesty:** `confirmedReasons` contains ONLY reason phrases actually found in the text or
> readable notice supplied by the citizen (each with the short quoted wording). Everything else is
> in `possibleCauses` with a `basis` (`portfolio_check`, `document_check`, `ai_possibility`,
> `manual_review`). Every response carries `isOfficialDecision: false` and a disclaimer that only
> the scheme authority can explain an official rejection or decide an appeal.

## What was built

### Backend (`backend/app/rejection/`)
| File | Responsibility |
|---|---|
| `rules.py` | 14 conservative regex patterns for explicitly stated reasons (income above cap, expired/missing income certificate, e-KYC pending, bank/Aadhaar seeding, name/DOB mismatch, category certificate, institution verification, marks, age, duplicate, deadline, incomplete documents, not eligible), scheme-name detection, indicative portfolio/vault checks, plain-language summary and official assistance channels. |
| `service.py` | Text and notice pipelines, in-memory OCR via the vault's `ocr.extract_text` (PDF text layer → Tesseract; AI vision deliberately disabled for notices), optional Gemini possibility suggestions (never official-reason claims), structured `RejectionAnalysis` persistence, owner-scoped list/get/delete. |
| `router.py` | `/v1/rejection` REST endpoints. |
| `schemas.py` | Strict text input validation. |

`RejectionAnalysis` in `backend/app/models.py` stores only the derived structured result — never
the uploaded notice file or raw OCR text. PDF/JPG/PNG notices are validated by magic bytes and
size limits (`DOCUMENT_MAX_FILE_MB`), and unreadable notices return `status: "unable_to_read"`
with honest guidance instead of inventing a reason.

### Privacy rules
- All endpoints require authentication; every saved analysis is owner-scoped (404 for other users).
- Portfolio checks require `portfolio_storage` consent; vault checks require `document_storage`.
- Notices are read in memory only: no AI-vision upload, no vault entry, no raw text in the database.
- Optional Gemini output is capped at 3 general possibilities and labelled `ai_possibility`.

### API
| Method | Path | Purpose |
|---|---|---|
| POST | `/v1/rejection/analyze` | `{ text, scheme_id? }` → structured analysis |
| POST | `/v1/rejection/analyze-notice` | multipart `file`, optional `scheme_id` → OCR + analysis |
| GET | `/v1/rejection/analyses` | Recent analysis summaries for the user |
| GET | `/v1/rejection/analyses/{id}` | Full saved analysis |
| DELETE | `/v1/rejection/analyses/{id}` | Delete one analysis |

### Mobile (`src/`)
- `services/rejectionApi.ts`, `services/endpoints.ts`, `screens/main/RejectionAnalysisScreen.tsx` —
  **Rejection analysis** screen: optional scheme picker, multiline rejection text, PDF/JPG/PNG notice
  picker, confirmed reasons (with quoted wording + simple explanation + corrective action),
  separately labelled possible causes, ordered next steps, document checklist deep-link, official
  assistance channels with links, and past-analysis history.
- Entry points: **My Applications**, **Application Detail**, and **Help & Support**.
- `InputField` gained an optional `inputStyle` prop for multiline inputs (backwards compatible).

## Verification
```bash
cd backend && python -m pytest tests/test_rejection.py -q   # 7 new tests
cd backend && python -m pytest -q                           # 147 total
cd .. && npm run typecheck
```

## Demo journey (Feature 9)
1. Open **My Applications → Analyse a rejection notice** (or an individual application).
2. Paste: *"Your Post-Matric Scholarship (SC) application was rejected: the income certificate expired and the bank account is not Aadhaar seeded."*
3. Press **Explain this rejection**: two reasons appear under **Confirmed from your text** with exact quotes, simple explanations and corrective actions; portfolio/vault findings appear separately under **Possible causes — not confirmed**.
4. Review the document checklist and official portal/nodal-officer assistance links, or upload a PDF/JPG/PNG rejection notice instead.

## Limitations
- Rule extraction covers common rejection wording in English; government notices in other languages
  or with unusual phrasing may yield no confirmed reasons (the app says so honestly).
- Image OCR requires Tesseract on the server; scanned PDFs without a text layer report
  *Unable to read* and ask the citizen to type the reason or upload a photo.
- Gemini suggestions are optional and only used when `GEMINI_API_KEY` is configured; they never
  claim to be the official reason.
