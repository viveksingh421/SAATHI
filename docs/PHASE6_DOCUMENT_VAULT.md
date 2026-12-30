# Phase 6 — Document Vault, OCR & Smart Verification

## 1. Configuration (server-side only)

Copy `backend/.env.example` to `backend/.env` and set:

```
DOCUMENT_ENCRYPTION_KEY=...          # Fernet key. REQUIRED in production.
DOCUMENT_STORAGE_DIR=data/vault      # private server directory (not web-served)
DOCUMENT_MAX_FILE_MB=10
DOCUMENT_MAX_STORAGE_MB_PER_USER=100
DOCUMENT_AI_OCR_ENABLED=false        # optional Gemini-vision OCR fallback (needs consent)
```

Generate a key with:

```
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

In development (`APP_ENV != production`) an empty key falls back to one derived from
`JWT_SECRET` so local files survive restarts. In production the server refuses to start
without an explicit key — losing it makes the vault unreadable, by design.

OCR needs the Tesseract binary for image files (`apt install tesseract-ocr`); the Python
side (`pytesseract`, `pypdf`, `Pillow`, `cryptography`) is in `backend/requirements.txt`.
Without Tesseract the vault still works: born-digital PDFs are read from their text layer
and images are honestly reported as *Unable to verify* instead of being guessed at.

## 2. Upload & secure storage (`backend/app/documents/storage.py`, `service.py`)

- Accepted types: **PDF, JPG, JPEG, PNG** — decided by magic bytes, never by the
  filename or the client-supplied `Content-Type`. Images must actually decode (Pillow).
  Anything else → `415 FILE_TYPE_NOT_ALLOWED`; damaged images → `422`.
- Size limits enforced while streaming: per-file (`DOCUMENT_MAX_FILE_MB`, `413
  FILE_TOO_LARGE`) and per-user vault quota (`413 STORAGE_QUOTA_EXCEEDED`).
- Upload requires explicit per-upload consent (`consent_storage=true`); the first grant
  is written to the append-only `consent_records` log under purpose
  `document_storage`. Optional AI reading needs a second, separate consent.
- Files are Fernet-encrypted (AES-128-CBC + HMAC) and stored as
  `{storage_dir}/{user_id}/{document_id}.enc` with `0600` permissions. The `user_id`
  always comes from the access token. The database holds metadata, the SHA-256 of the
  plaintext, masked numbers only (Aadhaar/account → `XXXX-XXXX-1234`), the extracted
  fields, and the *encrypted* raw OCR text.
- **Secure deletion** overwrites the ciphertext with random bytes, fsyncs, then unlinks,
  and removes the row. An audit event (`document_events`) survives with `document_id`
  set to NULL so the trail remains without the document.
- Nothing sensitive touches a public blockchain, a public bucket or a web-served path.

## 3. OCR (`backend/app/documents/ocr.py`, `extract.py`)

Engines in order: PDF text layer (`pypdf`) → Tesseract for JPG/PNG → Gemini vision
(only with `DOCUMENT_AI_OCR_ENABLED`, a configured key, **and** the user's upload-time
consent; the image leaves the server in that case, so it is never the default).

The outcome records engine, status (`done|unavailable|failed`), word count and
confidence. Field extraction is conservative and mostly label-driven (`Name:`,
`Valid till:`, `Date of Birth:` …) plus currency-marked income amounts and Aadhaar /
account-number formats. Extracted: name, date of birth, issue/expiry dates, certificate
or document number (masked), issuer, institution, income amount, account number
(masked), address, caste category, image dimensions. Missing pieces stay `null` —
verification explains them instead of guessing.

## 4. Verification (`backend/app/documents/verify.py`)

Rule-based and explainable; compares the readable details with the user's saved
profile (name, DOB, institution, income) and the document's own validity:

| Status | Meaning |
|---|---|
| `verified` ("Verified information") | Everything we could read matches the profile |
| `needs_attention` | Readable, but something is off — each warning carries a plain-language reason |
| `expired` | Validity period has ended (printed date or user-noted expiry) |
| `unable_to_verify` | No OCR engine could read the file |

Checks: readability (word count, OCR confidence, image resolution), expected fields per
category present, name mismatch, date-of-birth mismatch, institution mismatch, income
mismatch (>25% vs profile), expiry passed / expiring within 90 days. Every result
carries the disclaimer that OCR consistency **does not prove official authenticity** —
only the issuing authority or scheme office decides that.

## 5. Categories

`aadhaar_identity`, `income_certificate`, `caste_certificate`, `domicile_certificate`,
`marksheet`, `college_id`, `institution_certificate`, `bank_document`, `address_proof`,
`age_proof`, `photo`, `other` — each with expected readable fields used by verification.
`GET /v1/documents/categories` serves labels, icons, counts, limits and the AI-OCR
availability flag, so the app never hard-codes them.

## 6. Pre-submission checker (`backend/app/documents/checklist.py`)

`POST /v1/documents/checklist {scheme_id}` classifies each required-document string in
the scheme catalogue into a vault category (keyword rules, e.g. "Aadhaar-seeded Bank
Passbook" → bank documents; "(if applicable)" → optional) and compares it with the
vault: `satisfied`, `needs_attention` (expired/unreadable/mismatched match, with
reasons), `missing`, or `manual_review` (no category rule matched — the official list
must be checked by hand). The app groups results for the user and deep-links missing
items into the upload flow with the category preselected.

## 7. API (`/v1/documents`, authenticated, owner-scoped)

| Method | Path | Purpose |
|---|---|---|
| POST | `` | Multipart upload (`file`, `category`, `title?`, `user_declared_expiry?`, `consent_storage`, `consent_ai_ocr?`) → 201 with OCR + verification |
| GET | `` | List with `category`, `status`, `q` filters + global summary counts |
| GET | `/categories` | Category definitions, per-user counts, limits |
| GET | `/{id}` | Document detail (extracted fields + verification) |
| PATCH | `/{id}` | Rename / recategorise / set-or-clear expiry (re-verifies) |
| DELETE | `/{id}` | Secure delete (overwrite + unlink) |
| GET | `/{id}/download` | Decrypted file; `?inline=true` for preview, `nosniff`, `Cache-Control: private, no-store` |
| POST | `/{id}/verify` | Re-run OCR + verification on the stored copy |
| POST | `/{id}/replace` | Replace the file (clearer scan), keeping title/category |
| POST | `/checklist` | Pre-submission checker for one scheme |

Another user's document is indistinguishable from a missing one (404 on every verb).

## 8. Mobile app

- `DocumentVaultScreen` — real vault: search (title/name/issuer/numbers), category
  chips, summary counts, attention banner, encrypted-storage note.
- `DocumentUploadScreen` — file picker (PDF/JPG/PNG), camera capture, photo library,
  category select with expected-fields hint, optional expiry, required storage consent
  (+ optional AI-reader consent only when the server offers it), client-side type/size
  checks mirroring server limits. Success lands on the detail screen.
- `DocumentDetailScreen` — live preview (image via authenticated download; PDF via the
  device viewer), verification card with every warning explained, extracted-details
  card, edit (title/category/expiry), download, re-verify, replace-file, secure delete
  with confirmation.
- `DocumentCheckerScreen` — pick a scheme (also deep-linked from the scheme detail
  screen's documents section), grouped results with reasons and one-tap upload for
  missing items.
- `src/services/documentApi.ts`, `src/hooks/useDocuments.ts`,
  `src/services/documentFiles.ts`, `src/utils/documentView.ts` hold the contracts,
  data hooks, platform file handling (web Blob URLs; native `expo-file-system` +
  share sheet) and view mapping. Profile screen now reads real vault counts.

## 9. Verification

```bash
cd backend && python -m pytest tests/test_documents.py -q   # 29 vault tests
cd backend && python -m pytest tests/ -q                    # 125 total
cd .. && npm run typecheck
```

Covered: auth + cross-user isolation (404s), consent gating, magic-byte type checks,
damaged-image rejection, size/quota limits, encryption at rest + byte-exact download,
PDF OCR extraction (name/income/masked number), name & income mismatch warnings,
expired / expiring-soon / unable-to-verify outcomes, rename/recategorise/expiry edits,
replace, secure delete + surviving audit event, search/filters, checklist
classification and matching, and the portfolio-consent regression (the vault's
`document_storage` purpose must not break the portfolio consent view).

## 10. Known limitations

- Image OCR needs the Tesseract binary on the server; scanned PDFs (no text layer)
  cannot be rendered page-by-page here, so they report *Unable to verify* with an
  explanation and the image preview still works. Upload photos of scanned pages as
  JPG/PNG for reading.
- The Gemini-vision fallback was not exercised against a live key in this environment;
  it is off by default and consent-gated.
- Verification is a consistency check against the user's own profile and the readable
  text. It is not forgery detection and never claims official authenticity.
- The app was type-checked and the web bundle compiled + served in this environment;
  camera/file-picker flows were not run on a physical device.
