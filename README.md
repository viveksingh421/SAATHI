# 🇮🇳 Scheme Saathi - One Profile. Many Opportunities!!

**AI-Powered Government Scheme & Scholarship Assistance Platform**

Scheme Saathi is an intelligent mobile application designed to help citizens discover suitable government schemes and scholarships, check eligibility, manage documents, and track applications and payments through AI-powered assistance.

---

## 📐 Phase 17 — Responsive Phone + Desktop Layouts (Implemented)

The same codebase now renders a genuine phone UI and a genuine desktop/web UI instead of a
stretched phone screen.

- **Breakpoints** — `src/theme/responsive.ts` (`< 640` mobile, `640–1023` tablet, `≥ 1024` desktop,
  `≥ 1440` wide) read through `useResponsive()`, so screens never measure the window themselves.
- **Centred shell** — `Screen` centres content in a 1120 px column (forms and reading screens cap
  tighter, 720–900 px) and clears the floating tab bar on wide screens.
- **Real grids** — `Columns` turns card lists into 2-up (tablet) and 3-up (desktop) wrapping grids
  with `minWidth: 0` cells, so long labels and rupee amounts never overflow.
- **Two-panel dashboards** — Home, Profile, Discover and Notifications pair a hero/summary with the
  list beside it once there is room.
- **Adaptive art** — `HeritageScene` derived its height from its own measured width, so hero
  illustrations keep their proportions at every column width.
- **Navigation** — the bottom tab bar becomes a centred floating pill on tablet and desktop.

---

## 🖼️ Phase 16 — Heritage Illustration Set (Implemented)

The single India Gate vector from Phase 15 is replaced by **eight hand-authored heritage scenes**
built to the supplied reference sheet: ivory paper, one monument silhouette, a watermark motif
(Ashoka Chakra / mandala / birds) and the tricolour ribbon along the bottom edge. Still zero
bundled photography — no licensing risk, no AI-looking stock images.

| Variant | Artwork | Screen |
| --- | --- | --- |
| `gate` | India Gate at golden hour + chakra watermark + corner ribbon | Splash |
| `gateMist` | Misty India Gate, mandala corner, birds | Welcome |
| `chakra` | Ashoka Chakra over the secretariat skyline | Auth headers |
| `parliament` | North Block with the national flag, tree canopy | Home greeting |
| `sansad` | Circular Sansad Bhavan with flag | Profile |
| `redFort` | Lal Qila frontage with domes and flag | Discover |
| `scholarship` | Cap over books with mint waves | Discover in scholarship mode |
| `vault` | Phone, ID card and verification shield | Document vault empty state |

- **Geometry as data**: `src/components/visuals/heritageArt.ts` holds every shape, palette and
  gradient as plain primitives; `HeritageScene.tsx` renders it with `react-native-svg`
  (unique gradient ids per instance, optional ivory `scrim`, rounded corners).
- **Offline preview**: `scripts/preview-heritage.cjs` serialises the same geometry to plain
  `.svg` files so artwork can be reviewed without building the app.
- Every scene was rendered and reviewed at its real hero height before wiring it in
  (splash 336, welcome 238, auth 158, home 196, discover 152, profile 204, vault 142).

---

## 🎨 Phase 15 — Premium UI/UX Redesign: Modern Bharat × Premium Technology (Implemented)

A complete visual redesign of every screen — no new product claims, no removed features, no new
dependencies. The palette, type scale, heritage artwork and all primitives are documented in
[`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md).

- **Design tokens** (`src/theme/`): emerald `#08785B`, royal green `#159B72`, royal gold `#C6A24A`,
  warm ivory `#FAF9F4`, deep navy `#172B3A`, saffron `#E9A64B`, hairline `#E8EAE6`, plus gradient
  presets (`brand`, `gold`, `goldenHour`, `emeraldDusk`, `mint`). Plus Jakarta Sans titles / DM Sans
  body, remapped to the 11–30 pt scale.
- **Heritage, drawn not bought**: `components/visuals/HeritageHero.tsx` is a hand-authored
  `react-native-svg` India Gate at golden hour with a jali pattern and scrim. No stock or
  AI-generated monument photography is bundled — used on splash, welcome/auth, home greeting,
  discover and profile headers only.
- **New primitives**: `SectionHeader`, `StatTile` (gradient fintech tiles), `Timeline` (vertical
  six-stage tracker), `ExpandablePanel`, `Skeleton`/`SkeletonCard`, `CircleProgress` sizing, gradient
  buttons, heritage auth header.
- **Screens redesigned**: splash, welcome, onboarding, login/register/reset, home dashboard
  (greeting + completion ring + quick actions + recommendations + deadlines + tracker + alerts),
  discover (heritage header, category scroller, richer scheme cards with department, benefit,
  eligibility line, deadline and "View details"), AI assistant (layered header, restyled bubbles,
  animated typing dots, premium composer), applications (stat tiles + inline six-stage timelines,
  demo-seeding button removed), payment history (fintech summary tiles, All/Successful/Pending/Failed
  filters, readable transaction rows with amount and status on their own lines), profile portfolio
  (identity hero, completion checklist, expandable detail groups, vault summary), document vault,
  notifications, scheme detail (gradient hero with stacked meta rows), application detail timeline,
  rejection analysis and grievance assistance.
- **Navigation**: animated bottom tab bar — emerald selected icon in a mint pill, muted grey inactive,
  labels sized so "Assistant"/"Applications" never clip; stack transitions set to a 220 ms slide.
- **Responsiveness**: every screen honours safe-area top/bottom insets, scroll screens clear the tab
  bar, keyboard-aware shells keep inputs visible, and flexible `flex: 1 / minWidth: 0` wrappers plus
  `adjustsFontSizeToFit` on figures prevent the narrow-column / vertical-letter-wrap defect.
- **Honesty preserved**: `SIMULATED` / `DEMO` / `INDICATIVE` / `UNVERIFIED DEMO` labels stay on every
  mock surface; payment statuses are derived from the local demo ledger and the UI says so.

```bash
npm run typecheck && npm test      # 45 mobile tests, 7 suites
npx expo export --platform web     # production web bundle
```

---

## 🧱 Phase 14 — Migrations, Tests, Lint & Device Alerts (Implemented)

Engineering hardening so the project is deployable and regression-tested — no new product claims.

- **Alembic migrations** (`backend/migrations/`, `backend/alembic.ini`): the baseline revision
  creates all 22 tables/indexes; `alembic upgrade head` runs before the API starts in containers
  (`backend/entrypoint.sh`). `DB_AUTO_CREATE=false` in production/Compose; kept `true` for SQLite dev.
- **Backend lint**: `backend/pyproject.toml` configures **ruff** (`E, F, I, B, UP, C4, SIM`), pinned in
  `backend/requirements.txt` so a fresh environment can lint, and the backend is clean.
- **Mobile unit tests**: **Jest** suites for validation rules, view/formatting helpers and the new
  device-alert planner (`npm test`).
- **Device reminder alerts**: `src/utils/reminderSchedule.ts` (pure planner) +
  `src/services/localNotifications.ts` (expo-notifications). Unread, dated reminders fire at 09:00
  local on their due date, nearest first, de-duplicated, capped at 20; read/undated/past reminders
  are never fired. Denied permission or web falls back to the in-app inbox, and sign-out cancels
  our scheduled alerts. Local notifications only — no push server, SMS or email.
- **CI** (`.github/workflows/ci.yml`): backend lint + pytest (with real Tesseract), a PostgreSQL 16
  migration upgrade/downgrade/re-upgrade job, and mobile typecheck + Jest.

```bash
cd backend && python -m ruff check . && python -m pytest -q   # 171 backend tests
cd .. && npm run typecheck && npm test    # 45 mobile tests
```
See `docs/PHASE14_ENGINEERING.md`.

---

## 🔗 Phase 13 — Payment History Demo / Local Hash Chain (Implemented)

Feature 6: append-only, tamper-evident **local SHA-256 hash chain** demonstrating payment history
without a public blockchain or hardcoded keys (`BLOCKCHAIN_MODE=local_demo` only). Only a scheme
id, amount, date and a one-way hash of an optional reference are written on-chain — no documents,
bank details, Aadhaar numbers or free-text notes. `GET /v1/payments/ledger/verify` recomputes all
hashes and detects tampering; appending requires explicit simulated acknowledgement and writes an
audit event. This is **not proof of a bank credit**.
- **API** (`/v1/payments/ledger`): `GET`, `GET /verify`, `POST /events`.
- **Mobile**: `PaymentLedgerScreen` with integrity badge, hash/prev-hash display and simulated event form.

```bash
cd backend && python -m pytest tests/test_ledger.py -q   # 4 new tests
cd .. && npm run typecheck
```
See `docs/PHASE13_BLOCKCHAIN_DEMO.md`.

---

## 📊 Phase 12 — Application & Payment Tracker (Implemented)

Feature 5: backend-backed **citizen-entered SIMULATED tracker** replacing the old static UI list.
Create, update, filter and delete application records (reference, submission date, stage, notes)
and record self-reported simulated payment entries (`isVerified: false`, explicit acknowledgement
required). All writes are owner-scoped and audited, and refresh Feature 3 reminders.
`/v1/payments/events` remains honestly empty until authorised DBT/payment APIs exist.
- **API** (`/v1/tracking`): `/applications` CRUD, `/payments` GET/POST/DELETE.
- **Mobile**: `ApplicationsScreen`, `TrackedApplicationFormScreen`, `ApplicationDetailScreen`,
  `HomeScreen`, plus a "Load 3 demo entries" action for clearly-labelled illustrative records.

```bash
cd backend && python -m pytest tests/test_tracking.py -q   # 4 new tests
cd .. && npm run typecheck
```
See `docs/PHASE12_APPLICATION_TRACKER.md`.

---

## 🔔 Phase 11 — Smart Reminders & Notification Preferences (Implemented)

Feature 3: personal reminders for **upcoming deadlines, renewals, expiring documents and missing
vault documents**, derived from the curated scheme directory, saved schemes/tracked applications
and own vault metadata — not live government notices. Idempotent generation via dedupe keys,
on-demand `POST /v1/reminders/refresh`, `python -m app.reminders.jobs --once` scheduler support,
and four persisted preference switches that also gate Phase 7 change alerts.
- **API** (`/v1/reminders`): `GET`, `POST /refresh`, read/dismiss, `GET/PATCH /preferences`.
- **Mobile**: `NotificationsScreen` (real reminders + change alerts), `HomeScreen` preview,
  `SettingsScreen` persisted toggles.

```bash
cd backend && python -m pytest tests/test_reminders.py -q   # 5 new tests
cd .. && npm run typecheck
```
See `docs/PHASE11_SMART_REMINDERS.md`.

---

## ⏱️ Phase 10 — Delay & Grievance Assistance (Implemented)

Feature 10: indicative delay checks and **citizen-approved** follow-up/grievance drafts.

- **SIMULATED sample timelines** (`backend/app/grievance/timelines.py`): 21 indicative durations
  labelled as demo values because the scheme catalogue contains no official SLAs. Citizens can
  override them with `official_expected_days` copied from their own acknowledgement
  (`basis: "user_supplied_official"`). Every assessment has `isOfficialFinding: false` and a
  disclaimer; terminal stages are reported as `closed`.
- **Official channels only**: helpdesk/nodal/grievance links come from the curated scheme
  directory; no invented contacts or automatic submissions.
- **Editable drafts** (`backend/app/grievance/service.py`, `GrievanceDraft` model): composed
  strictly from citizen-confirmed case facts, rejecting OTPs/passwords/PINs. `approvalRequired:
  true`, `submitted: false`; approval requires explicit acknowledgement and writes a
  `grievance_approved` audit event. Editing an approved draft resets it to `draft`.
- **API** (`/v1/grievance`): `GET /timelines`, `GET /channels`, `POST /check-delay`,
  `POST/GET /drafts`, `GET/PATCH/DELETE /drafts/{id}`, `POST /drafts/{id}/approve`.
- **Mobile**: `GrievanceAssistanceScreen` linked from My Applications, Application Detail
  (pre-filled case) and Help & Support.

```bash
cd backend && python -m pytest tests/test_grievance.py -q   # 8 new tests
cd backend && python -m pytest -q                           # 155 total
cd .. && npm run typecheck
```

See `docs/PHASE10_DELAY_GRIEVANCE.md` for the honesty rules, API contract and demo walkthrough.

---

## 🔍 Phase 9 — AI-Powered Rejection Analysis (Implemented)

Feature 9: explain a rejection notice or pasted reason while strictly separating **confirmed reasons**
from **AI-generated possibilities**.

- **Confirmed reasons** (`backend/app/rejection/rules.py`): 14 conservative patterns extract only
  reasons explicitly present in the citizen's text or readable notice, each with the short quoted
  wording, a plain-language explanation and a corrective action.
- **Possible causes**: indicative checks against consented portfolio facts and vault document
  status, plus optional server-side Gemini suggestions (max 3 general possibilities, labelled
  `ai_possibility`). Every response carries `isOfficialDecision: false` and a disclaimer that only
  the scheme authority decides.
- **Notice upload**: PDF/JPG/PNG validated by magic bytes and read in memory via the vault OCR
  pipeline — no file or raw OCR text is stored. Unreadable notices return `unable_to_read` with
  honest guidance.
- **Output**: ordered next steps, `POST /v1/documents/checklist` document readiness, official
  portal/nodal/helpdesk channels, and owner-scoped analysis history.
- **API** (`/v1/rejection`): `POST /analyze`, `POST /analyze-notice`, `GET/DELETE /analyses`,
  `GET /analyses/{id}`.
- **Mobile**: `RejectionAnalysisScreen` linked from My Applications, Application Detail and
  Help & Support.

```bash
cd backend && python -m pytest tests/test_rejection.py -q   # 7 new tests
cd backend && python -m pytest -q                           # 147 total
cd .. && npm run typecheck
```

See `docs/PHASE9_REJECTION_ANALYSIS.md` for the extraction rules, API contract and demo walkthrough.

---

## ✍️ Phase 8 — Smart Autofill for Sample Application Drafts (Implemented)

Completes Feature 8 on top of the Phase 6 encrypted vault: consent-based reuse of verified
portfolio and document details to prepare a **reviewable, SIMULATED sample application draft**.

- **Explainable field provenance** (`backend/app/autofill/service.py`): every field reports its
  source (`My Portfolio` / `Doc · <title>` / `You entered` / `Needs input`) and confidence;
  user overrides are preserved and marked as manually entered.
- **Consent & safety**: explicit `consent_autofill` plus `portfolio_storage`, `sensitive_data`
  and `document_storage` checks; only **verified** OCR values can auto-populate a field (expired
  or mismatched documents leave the field blank with a warning); only masked numbers are copied;
  no OTPs, portal passwords or PINs; drafts are labelled `SIMULATED` and never auto-submitted.
- **Review & approval**: editable fields, document checklist, audit-logged approval requiring
  explicit acknowledgement; editing resets approval.
- **API** (`/v1/autofill`): `GET/POST /drafts`, `GET/PATCH/DELETE /drafts/{scheme_id}`,
  `POST /drafts/{scheme_id}/approve` — all authenticated and owner-scoped.
- **Mobile**: `ApplicationAutofillScreen` linked from Scheme Detail, Document Checker and
  Document Vault; fixed stale FAQ copy about vault storage.

```bash
cd backend && python -m pytest tests/test_autofill.py -q   # 6 new tests
cd backend && python -m pytest -q                           # 140 total
cd .. && npm run typecheck
```

See `docs/PHASE8_SMART_AUTOFILL.md` for the field-resolution rules, API contract and demo journey.

---

## 🔄 Phase 7 — Scheme Change Impact Detector (Implemented)

Feature 7: monitors scheme rule changes, compares requirements before/after, identifies affected
citizens, explains why, persists personalised alerts and suggests a next action.

- **SIMULATED sample feed** (`backend/app/changes/sample_updates.py`): four curated "what-if" updates
  derived from `data/schemes.json` (income cap + certificate rule, fixed deadline, benefit + document
  rule, e-KYC record), each with `before`/`after` diffs, official source link, effective date and
  `simulated: true`. Nothing is presented as an official government announcement.
- **Explainable detector** (`backend/app/changes/detector.py`): consent-gated (`scheme_matching`);
  combines saved/viewed scheme signals, indicative portfolio match, rule-specific income/marks/deadline/
  benefit checks and the user's vault document categories & verification status into a `high` /
  `medium` / `low` alert with plain-language reasons and a suggested next action. Incomplete profiles
  are capped at `medium`. Public endpoints contain no citizen data; alerts are owner-scoped.
- **Scheduled job** (`backend/app/changes/jobs.py`): `python -m app.changes.jobs --once` or
  `CHANGE_MONITOR_INTERVAL_MINUTES` (>0) for the in-process loop. Production should use an external
  scheduler against PostgreSQL.
- **API** (`/v1/scheme-changes`): `GET ""` (public feed), `GET /{update_id}`, `GET /impact`,
  `POST /refresh`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all`,
  `DELETE /notifications/{id}`.
- **Mobile**: new `SchemeChangesScreen` (before/after diffs, "Why this matters for you", next step,
  official source, severity filters, mark-read/dismiss, "Check now") linked from Home, Notifications
  and Profile.

```bash
cd backend && python -m pytest tests/test_scheme_changes.py -q   # 9 new tests
cd backend && python -m pytest -q                                 # 134 total
cd .. && npm run typecheck
```

See `docs/PHASE7_SCHEME_CHANGES.md` for the full contract, privacy rules and demo walkthrough.

---

## 🗄️ Phase 6 — Secure Document Vault, OCR & Smart Verification (Implemented)

A private, encrypted document vault with OCR extraction, explainable verification against the
user's profile, and a pre-submission checker that compares a scheme's document list with the vault.

### Upload & security
- **PDF, JPG, JPEG, PNG only** — decided by magic bytes, never by filename or client
  `Content-Type`; images must decode. Per-file (`413`) and per-user quota limits are enforced
  while streaming. Upload requires explicit storage consent (logged under purpose
  `document_storage`); AI-assisted reading is a separate optional consent.
- Files are **Fernet-encrypted at rest** (`{DOCUMENT_STORAGE_DIR}/{user_id}/{id}.enc`, `0600`),
  the raw OCR text in the DB is encrypted too, and numbers are stored masked (`XXXX-XXXX-1234`).
  `DOCUMENT_ENCRYPTION_KEY` is required in production. Deletion overwrites the file with random
  bytes before unlinking, and an audit event survives the document. Nothing sensitive is ever
  placed on a public blockchain or in a web-served path, and every endpoint is owner-scoped
  (another user's document returns 404).

### OCR & verification
- Engines: PDF text layer (`pypdf`) → Tesseract for images → optional Gemini vision (only with
  `DOCUMENT_AI_OCR_ENABLED` + server key + per-upload consent). Extraction is label-driven and
  conservative: name, dates of birth/issue/expiry, certificate & account numbers (masked),
  issuer, institution, income amount, address, caste category.
- Verification statuses: **Verified information**, **Needs attention**, **Expired**,
  **Unable to verify** — every warning explains itself (readability, missing expected fields,
  name/DOB/institution/income mismatches vs the profile, expiry passed or within 90 days).
  OCR consistency is never presented as proof of official authenticity.

### Pre-submission checker
`POST /v1/documents/checklist` classifies each required-document string into a vault category
(income/caste/domicile/Aadhaar/bank/marksheets/college ID/bonafide/address/age proof/photo…)
and reports `satisfied`, `needs_attention`, `missing` (with "(if applicable)" → optional) or
`manual_review`, with reasons. The app groups these, deep-links missing items into upload with
the category preselected, and links here from the scheme detail screen.

### API (`/v1/documents`, authenticated)
| Method | Path | Purpose |
|---|---|---|
| POST / GET | `` | Upload (consent-gated, OCR + verify inline) · list with category/status/search filters |
| GET | `/categories` | Category definitions, counts, limits, AI-OCR availability |
| GET / PATCH / DELETE | `/{id}` | Detail · rename/recategorise/expiry (re-verifies) · secure delete |
| GET | `/{id}/download` | Decrypted file (`?inline=true` preview, `nosniff`, private cache) |
| POST | `/{id}/verify`, `/{id}/replace` | Re-run checks · replace with a clearer scan |
| POST | `/checklist` | Pre-submission document check for one scheme |

### Verification
```bash
cd backend && python -m pytest tests/test_documents.py -q   # 29 new Phase 6 tests (125 total)
cd .. && npm run typecheck
```

### Known limitations
- Image OCR needs the Tesseract binary on the server (`apt install tesseract-ocr`); scanned PDFs
  without a text layer report *Unable to verify* (preview still works) — upload JPG/PNG photos
  of scanned pages for reading. The Gemini-vision fallback is off by default, consent-gated, and
  was not exercised against a live key here.
- Verification compares readable details with the user's own profile; it is not forgery
  detection and never claims official authenticity.

See `docs/PHASE6_DOCUMENT_VAULT.md` for storage security, OCR engines, category definitions and
the full endpoint contract.

---

## 🤖 Phase 5 — AI Assistant & Smart Eligibility Engine (Implemented)

A grounded, multilingual AI assistant with a LangGraph agent orchestrator, a RAG pipeline over
verified scheme records, and an explainable condition-by-condition eligibility checker.

### Gemini is server-side only
`GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_ENABLED`, `AI_MAX_HISTORY_MESSAGES` and `AI_REPLAN_LIMIT` are
read by `backend/app/config.py` from **backend** environment variables. The mobile app only ever
calls authenticated `/v1/assistant/*` endpoints; no key or secret is placed in `EXPO_PUBLIC_*`.
With no key configured, `generationMode` is `verified_local`: answers are composed only from the
retrieved verified record excerpts, so the assistant still works offline from the model provider.

### RAG pipeline (`backend/app/ai/rag.py`)
- The corpus is built from `data/schemes.json` — 21 genuine schemes, each with `officialUrl`,
  `officialSourceLabel`, `lastVerified`, `verificationStatus` and a verification note — chunked by
  topic (overview, eligibility, documents, application process, benefits, deadline, official
  guidelines), plus a plain-language glossary. 165 chunks in total.
- Retrieval is deterministic IDF-weighted lexical matching with multilingual query expansion
  (English/Hindi/Marathi aliases) and phrase signals. Intent hints rank the right chunk type; a
  confident lexical match is required, so an unrelated question does not surface random scheme rules.
- Retrieved excerpts are the **only** factual context given to Gemini. Generated URLs are checked
  against that context; an ungrounded link triggers the verified-local fallback.
- Every response carries source references with the official link, verification date, status and
  indicative-deadline flag. When nothing relevant is retrieved, the assistant explicitly says the
  information is not in the verified records and asks the user to check the official portal.

### Agentic architecture (`backend/app/ai/orchestrator.py`, `agents.py`)
LangGraph state graph: `OBSERVE → PLAN → SELECT AGENT → ACT → VERIFY → REPLAN` (`VERIFY` may replan
up to `AI_REPLAN_LIMIT`, then the graph continues through the remaining planned agents and responds).
Eight specialised agents, each with a **least-privilege toolbox and data scope**
(`TOOL_ALLOWLIST`, `AGENT_DATA_ALLOWLIST`, `ScopedContext`; anything outside them raises
`PermissionError`):

| Agent | Allowed tools (examples) |
|---|---|
| User Profiling | consent-gated portfolio summary, consent status |
| Scheme Discovery | scheme search, scheme detail, retrieved context |
| Eligibility Checking | evaluate eligibility, scheme criteria |
| Multilingual Assistance | glossary term lookup, jargon simplification |
| Document Verification | required documents, document readiness notes |
| Application Assistance | application steps, deadline, official portal |
| Tracking & Notification | upcoming deadlines, no-live-tracking notice |
| Rejection & Grievance | verification checkpoints, official escalation info |

The full agent/tool trace is returned with each reply and shown in the chat's "How this was answered"
panel. No agent can call another agent's tools or read data outside its own scope, and all tools are
read-only.

### Smart eligibility checker (`backend/app/ai/eligibility.py`)
`GET /v1/assistant/eligibility/{schemeId}` or `POST /v1/assistant/eligibility/check`. Uses the
consent-gated `EngineProfile` from Phase 3 to evaluate **seven individual conditions** (state,
income, education, category, gender, age, disability). Verdicts:
`Potentially eligible`, `Not eligible based on available criteria`, `More information required`.
A failed income cap produces an explicit explanation, e.g. *"Income requirement failed: your
recorded annual family income (₹600,000 / year) is above the verified ceiling (₹2.5 lakh annual
family income ceiling)."* Unknown conditions are never guessed; sensitive category data requires
consent. Every result has `isOfficialDecision: false`, the official source with verification date,
cautions, required documents, a link to the official portal and a plain-language disclaimer.

### Multilingual interface
English, Hindi and Marathi, with an extensible registry
(`backend/app/ai/languages.py`: `LANGUAGES`, `GLOSSARY`, `UI_STRINGS`, `SUGGESTED_QUESTIONS`).
Script/marker-based `detect_language`, 18-term jargon glossary with plain-language explanations
and aliases in all three languages (DBT, OTR, e-KYC, income ceiling, bonafide, nodal officer, …),
localised disclaimers, verdict labels and suggested questions. Adding another Indian language means
adding one registry entry plus its glossary/UI strings — no orchestration changes.

### Chat & voice (`src/screens/main/AIAssistantScreen.tsx`)
Real text input, server-persisted conversation history (with a conversation switcher), typing
indicator, localised suggested questions, source references with links and verification dates,
agent-trace panel, clear-conversation dialog, and a Chat / Eligibility tab switch. Voice input uses
`expo-speech-recognition` (`hi-IN`, `mr-IN`, `en-IN`) and spoken responses use `expo-speech`;
both degrade gracefully when the device lacks speech support. The UI labels themselves are
localised in `src/utils/assistantView.ts`.

### API (`/v1/assistant`, authenticated)
| Method | Path | Purpose |
|---|---|---|
| POST | `/message` | Grounded multilingual chat (LangGraph + RAG + Gemini/fallback) |
| GET | `/history` | Conversations and persisted messages |
| DELETE | `/history` | Clear one or all conversations |
| POST | `/eligibility/check`, GET `/eligibility/{schemeId}` | Explainable eligibility result |
| GET | `/languages`, `/suggestions`, `/status` | Language registry, prompts, corpus/config status |

### Safety rules
- No scheme rules, scholarship amounts, deadlines, eligibility criteria or official links are
  generated from thin air: the generator sees retrieved excerpts only and the fallback quotes them.
- Unverified records and indicative deadlines are flagged; unavailable information is stated plainly.
- Eligibility results are indicative predictions, never official decisions.
- All endpoints are auth-scoped; assistant history is per user; Gemini keys never leave the server.

### Verification
```bash
cd backend && .venv/bin/pytest -q   # 96 tests (19 new Phase 5 tests)
cd .. && npx tsc --noEmit
```

### Known limitations
- The Gemini path needs `GEMINI_API_KEY` and outbound access to the Gemini API; without either, the
  assistant uses verified local composition. It was not exercised against a live key here.
- Live application/payment tracking and verified scheme-specific grievance portals are not connected;
  the assistant states this rather than inventing a status, reason or helpline.
- Voice input depends on the device's speech-recognition service supporting `en-IN`/`hi-IN`/`mr-IN`;
  text input always works. UI flows have not been run on a physical device in this environment.

See `docs/PHASE5_AI_ASSISTANT.md` for the end-to-end data flow, configuration and guardrails.

---

## 🏠 Phase 4 — Home Dashboard & Scheme Discovery (Implemented)

A curated catalogue of genuine Indian government schemes and scholarships, personalised
recommendations driven by the portfolio engine, and a fully functional discovery experience.

### Scheme database (`data/schemes.json`)
- **21 genuine schemes/scholarships across all 13 discovery categories**, each with structured
  eligibility, benefits, income/education/category/age/disability requirements, documents,
  application process, deadline, official portal link and last-verified date.
- Verification status is explicit: `official` (details checked against a government source on
  `lastVerified`), `unverified` (genuine scheme, details still to be confirmed — 5 records),
  `demo` (placeholder). The UI always surfaces this distinction.
- Indicative deadlines are flagged (`deadlineIsIndicative`) and must be re-confirmed on the portal.
- The same JSON powers the API (`backend/app/schemes/catalogue.py`) and the app
  (`src/data/schemes.ts`), so both serve identical records.

### Home dashboard
Personalised greeting, profile completion percentage with a nudge card, recommended schemes,
scholarship recommendations, upcoming deadlines with countdown badges, application progress,
recent alerts, document vault and AI assistant shortcuts, and a payments section that only shows
**verified** events (currently an explicit "no verified payment events" notice — nothing is invented).

### Discovery (`DiscoverScreen`)
- **Search** across scheme name, department, beneficiary type, education level, state and category.
- **Filters**: central/state level, scholarships-only, income requirement, education requirement,
  application availability, beneficiary category and state — combinable, with one-tap clearing.
- **13 category chips**, sorting (relevance / deadline / A–Z), recently-viewed row, loading,
  error and empty states.

### Scheme detail
Description, department, target beneficiaries, eligibility criteria, benefits, income and education
requirements, age/category/gender/disability conditions, documents, step-by-step application
process, deadline (with indicative flag), last-verified date and note, bookmark, share, and a
confirmation dialog before opening the official portal.

### Recommendations (consent-gated, never a guarantee)
The engine compares the profile facts from Phase 3 against each scheme's structured requirements.
It returns an indicative score and label ("Strong match" … "Check requirements"), **why** it may
match, missing portfolio information, documents required, a recommended next action, and explicit
cautions (e.g. income above the cap, category mismatch, unverified record). Scoring a profile
version clears the stale flag via `mark_recommendations_computed()`. Every surface repeats that
eligibility and approval are decided by the government authority — never by Scheme Saathi.

### API (`/v1/schemes`, `/v1/payments`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/v1/schemes` | Search + filter catalogue (public): `q`, `category`, `level`, `state`, `beneficiary`, `education`, `income_cap`, `availability`, `scholarships_only`, `sort` |
| GET | `/v1/schemes/categories` | Filter options (categories, tags, education levels, availability) |
| GET | `/v1/schemes/deadlines` | Known upcoming deadlines, soonest first |
| GET | `/v1/schemes/{id}` | Full scheme detail |
| GET | `/v1/schemes/recommended` | Personalised, explainable recommendations (consent-gated) |
| GET/POST/DELETE | `/v1/schemes/saved`, `/v1/schemes/{id}/save` | Bookmarks (per user) |
| GET/POST | `/v1/schemes/recent`, `/v1/schemes/{id}/view` | Recently viewed (per user) |
| GET | `/v1/payments/events` | Verified payment events (empty until an integration exists) |

### Running the tests
```bash
cd backend && pytest -q                 # full backend suite
cd .. && npm run typecheck && npm test  # mobile types + Jest suites
```

### Known limitations
- Recommendations are indicative only; no eligibility or approval is ever asserted.
- Payments: no DBT integration is connected, so the dashboard shows an explicit empty notice.
- Portfolio and discovery screens have not been run on a device yet.
- Database schema changes now ship as Alembic revisions (`backend/migrations/versions/`);
  `create_all` remains only for SQLite development and tests.

---

## 🧾 Phase 3 — Smart Citizen Portfolio (Implemented)

Enter your details once. They are reused across scheme discovery and application workflows.

### What it does
- **Five sections** in a multi-step form with a progress indicator: Personal details, Education, Financial information, Family, and Additional information.
- **Hub** (My Portfolio): completion percentage, the list of still-missing required fields (each tappable), section status, consent summary, and deletion.
- **Consent management**: portfolio storage, scheme matching, and sensitive-data consent. Each has plain-language text. Withdrawing one asks for confirmation. Consent is append-only and recorded with a policy version (`2026-12-30-v1`).
- **Profile completion**: only applicable required fields count. Academic fields are required only for academic levels.
- **Smart profile engine**: `GET /v1/portfolio/engine-profile` returns a structured profile for the matching engine. It reports `information_complete` and `missing_fields`, and never says "eligible" from incomplete data.
- **Recalculation flag**: changing any matching-relevant detail bumps `profile_version` and marks previously recommended schemes stale. The app shows this to the user.

### Privacy rules
- Sensitive fields (category, occupation, disability, special beneficiary) are stored only with active sensitive-data consent. Withdrawing consent deletes them.
- Withdrawing portfolio storage deletes all portfolio data, family records, and change history. The account is kept.
- Every endpoint is scoped to the signed-in user. No portfolio data is shared between users.
- Optional fields can always be skipped. Skipping never blocks the rest of the app.
- Change history records field names only, never values.

### API (`/v1/portfolio`, authenticated)
| Method | Path | Purpose |
|---|---|---|
| GET | `` | Full portfolio view, completion, consents, status |
| PATCH | `personal`, `education`, `financial`, `additional` | Update a section (only sent fields change) |
| PATCH | `family` | Replace parents' occupation, dependants count, and members |
| POST | `consents` | Grant or withdraw `portfolio_storage`, `scheme_matching`, `sensitive_data` |
| DELETE | `` | Delete all portfolio data and withdraw consents |
| GET | `engine-profile` | Structured profile for the matching engine |

### Running the tests
```bash
cd backend && pytest -q   # 61 portfolio and auth tests (77 total with Phase 4 scheme tests)
cd .. && npx tsc --noEmit
```

### Known limitations
- Phase 4 implements the matching engine; see the Phase 4 section above.
- Portfolio screens have not been run on a device yet.
- Database schema changes are applied with `create_all`. Migrations are needed before production.

---

## 🔐 Phase 2 — Authentication & Onboarding (Implemented)

Registration, login, logout, forgot/reset password, secure session management and a five-step
onboarding introduction, connected to a FastAPI backend with a PostgreSQL-ready data layer.

### Backend (`backend/`)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # set JWT_SECRET for anything beyond local dev
uvicorn app.main:app --host 0.0.0.0 --port 8000       # API docs at http://localhost:8000/docs (non-production)
pytest                                                # 37 backend tests
```

| Method | Path | Purpose |
|---|---|---|
| POST | `/v1/auth/register` | Create account (all registration fields + consents), returns session |
| POST | `/v1/auth/login` | Sign in with email **or** mobile number |
| POST | `/v1/auth/refresh` | Rotate refresh token, issue new access token |
| POST | `/v1/auth/logout` | Revoke the session behind a refresh token (idempotent) |
| GET | `/v1/auth/me` | Current user (protected) |
| POST | `/v1/auth/onboarding/complete` | Record that the introduction was completed or skipped (protected) |
| POST | `/v1/auth/forgot-password` | Request a 6-digit reset code (generic response) |
| POST | `/v1/auth/reset-password` | Set a new password with the code; signs out all devices |

Errors use one shape: `{"error": {"code", "message", "details?"}}`. Validation errors carry per-field messages.

### Security model
- **Passwords**: bcrypt (cost 12). Plain-text passwords are never stored or logged. Policy: 8–72 bytes, at least one letter and one number.
- **Access token**: signed JWT (HS256), 15-minute lifetime, held **in memory only** on the device.
- **Refresh token**: signed JWT, 30-day lifetime, **rotated on every use**. Each refresh token maps to a server-side session row, so logout and password reset revoke it immediately.
- **Refresh-token reuse** (a revoked token presented again) revokes every session of that user, which is treated as possible token theft.
- **Device storage**: only the refresh token is persisted, in `expo-secure-store` (Android Keystore-backed encrypted storage).
- **Protected routes**: the app navigator only mounts the tab and detail screens when a session is established. The API checks the bearer token on every protected endpoint.
- **Session expiry**: protected calls refresh the access token shortly before it expires and retry once after a 401. If the server reports the session is gone, the user is returned to sign-in with a notice. A network drop never signs the user out.
- **Brute force**: the account locks for 15 minutes after 5 failed sign-ins. Unknown-account and wrong-password responses are identical.
- **Password reset codes**: 6 digits, hashed (HMAC-SHA256 with the server secret), valid for 15 minutes, single use, locked after 5 wrong attempts, and only the latest code is valid. Forgot-password responses do not reveal whether an account exists.

### Mobile app
- `src/hooks/useAuth.tsx`: session provider (restore on launch, sign in, register, sign out, expiry).
- `src/services/`: `apiClient` (bearer handling, single-flight refresh), `authApi` (typed contracts), `tokenStorage` (SecureStore).
- `src/utils/validation.ts`: client validation that mirrors the server rules.
- Screens: Welcome · Register · Login · Forgot password · Reset password · Onboarding (5 steps, Skip available) · then the app.
- Password visibility toggles, inline success / error / info messages, loading states, keyboard-aware forms with focus chaining, back navigation, and separate Terms and Privacy consent.

Configure the API address in `.env` (`EXPO_PUBLIC_API_BASE_URL`). On a physical Android device use your computer's LAN IP, for example `http://192.168.1.20:8000`, and make sure the backend is started with `--host 0.0.0.0`.

### Verification
```bash
pytest                                  # in backend/: 37 API tests (registration, login, lockout, refresh rotation, reuse detection, logout, reset flow, production config)
API_URL=http://127.0.0.1:8000 scripts/auth-e2e/run.sh   # 21 end-to-end checks of the mobile service layer against a running backend
npm run typecheck
```

### Known limitations (to address before production)
- **Reset-code delivery**: no SMS/email provider is integrated. In development the code is written to the server log and, with `EXPOSE_RESET_CODE=true`, returned to the app for testing. In production nothing is logged; `deliver_reset_code` in `backend/app/notifications.py` must be wired to a provider.
- **Database migrations**: tables are created on startup. Introduce Alembic before the first production schema change.
- **Transport**: development uses plain HTTP to a LAN address. Production must use HTTPS only.
- **District**: free text, validated for format only. Integrating a full state→district master list is a follow-up.
- **Rate limiting**: lockout is per account. Add IP-level rate limiting at the gateway for production.
- **Not yet run on a device**: UI flows were verified by compiling the Android bundle and by the API-level checks above. Run through the screens on an emulator or phone before release.

---

## 📱 Phase 1 — Project Foundation & UI/UX (Complete)

A React Native **Expo + TypeScript** mobile app, **Android-first**, with a premium
fintech-inspired design system and a fully navigable set of initial screens.

### Tech foundation
- **Expo SDK 58** with TypeScript, React Native, React Navigation (native-stack + bottom-tabs).
- **React Navigation** with a typed route graph, bottom tab bar and push screens.
- **Brand design system**: Deep Emerald Green, Midnight Navy, Royal Gold, Warm Ivory, Saffron & light green.
- **Reusable component library** (buttons, inputs, cards, badges, progress, search, filter chips, dialogs, states).
- **Environment configuration** via `.env` / `app.config.ts` (`EXPO_PUBLIC_*`), with a typed `apiClient`
  and planned REST `endpoints` ready for the FastAPI backend (Phase 2+). No fake backend calls are implemented.

### Run it
```bash
npm install
cp .env.example .env      # configure EXPO_PUBLIC_API_BASE_URL for backend (optional for UI)
npm start                 # Expo dev server  → press a / i for Android
```

### Project structure
```
App.tsx                 # Entry: font loading, providers, navigation container
app.config.ts           # Expo config (Android primary, env injection)
metro.config.js         # Expo Metro config
.env / .env.example     # Environment variables
src/
  theme/                # colors, typography, spacing, radii, shadows (design tokens)
  components/
    ui/                 # Reusable primitives (Button, Card, InputField, SearchBar, Dialog, ...)
    domain/             # SchemeCard, DocumentCard, NotificationCard, ProfileCard, ApplicationCard
    brand/              # Logo / BrandLockup
  navigation/           # RootNavigator, MainTabs, theme, typed routes
  screens/
    splash/             # SplashScreen
    auth/               # Welcome, Onboarding, Login, Register
    main/               # Home, Discover, AIAssistant, Applications, Profile + detail screens
  hooks/                # useAuth (session provider backed by the API)
  services/             # apiClient, authApi, tokenStorage, endpoints, types
  utils/                # client-side validation
backend/                # FastAPI service: auth routes, JWT, bcrypt, SQLAlchemy models, tests
scripts/auth-e2e/       # end-to-end check of the mobile auth client against a running backend
  data/                 # Realistic sample content
  types/                # Domain models
  config/               # Typed env access
docs/DESIGN_SYSTEM.md    # Full UI design system documentation
```

### Screens implemented
Splash · Welcome · Onboarding · Login · Registration · Forgot/Reset password · Home dashboard · Scheme Discovery ·
Scheme Detail · AI Assistant · Document Vault · Document Detail · Applications · Application Detail ·
Profile · Profile Edit · Notifications · Settings · Help & Support.

All screens are reachable through navigation with no dead buttons. Application statuses are clearly
labelled as **simulated/illustrative** until live government APIs are connected. Since Phase 5, AI
replies are grounded in verified scheme records (not illustrative); see the Phase 5 section.

---

## 🚀 Key Features

1. **Smart Portfolio Creation** - Create one reusable profile with personal, educational, income and family details.
2. **Multilingual AI Assistance** - Understand schemes, eligibility and application procedures through text or voice.
3. **Smart Notifications** - Receive alerts about relevant schemes, deadlines and renewals.
4. **Document Verification** - Identify missing, expired, unreadable or mismatched documents.
5. **Application & Payment Tracker** - Monitor application progress and available verified payment updates.
6. **Blockchain Payment History** - Maintain tamper-evident payment events and transaction references.
7. **Scheme Change Impact Detector** - Get alerts about changes in eligibility, benefits, deadlines and requirements.
8. **Secure Document Vault & Smart Autofill** - Store documents securely and reuse verified information.
9. **AI-Powered Rejection Analysis** - Understand possible rejection reasons and suggested corrections.
10. **Delay & Grievance Assistance** - Identify potential delays and prepare grievance or follow-up drafts.

## 🤖 Agentic AI Architecture

Scheme Saathi uses a central **AI Orchestrator** powered by LangGraph to coordinate specialised agents:

- User Profiling Agent
- Scheme Discovery Agent
- Eligibility Checking Agent
- Multilingual Assistance Agent
- Document Verification Agent
- Application Assistance Agent
- Tracking & Notification Agent
- Rejection & Grievance Agent

**Agentic Workflow:**

`OBSERVE → PLAN → SELECT AGENT / TOOL → ACT → VERIFY → REPLAN`

Unlike a basic chatbot, Scheme Saathi coordinates multiple agents to complete multi-step tasks and guides users throughout their application journey.

## 🛠️ Proposed Technology Stack

| Component | Technologies |
|---|---|
| Mobile App | React Native / Flutter |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| Agentic AI | Gemini Flash, LangGraph |
| RAG | Sentence Transformers, FAISS |
| Document Processing | OCR, PyMuPDF |
| Voice Assistance | Speech-to-Text, Text-to-Speech |
| Blockchain | Polygon Testnet / Hyperledger Fabric |
| Security | Encryption, Authentication, Role-Based Access |
| Deployment & Monitoring | Docker, Secure Cloud, LangSmith, Prometheus |

## 🔄 How It Works

1. User creates a personal portfolio.
2. AI understands the user's requirements.
3. Relevant government schemes and scholarships are discovered.
4. Eligibility is checked.
5. Required documents are verified.
6. Application details are prepared using smart autofill.
7. User reviews and approves the application.
8. Application and available payment updates are tracked.
9. AI assists with delays, changes and rejection explanations.

## 🎯 Expected Impact

- Easier access to government schemes and scholarships.
- Reduced confusion around eligibility requirements.
- Better accessibility through multilingual assistance.
- Fewer document-related errors.
- Reduced repetitive paperwork.
- Improved application transparency.
- Easier grievance and follow-up processes.

## 🔐 Safety & Privacy

- User consent before collecting, storing or reusing information.
- Encrypted data and secure document storage.
- User approval before application submission.
- No OTPs or banking PINs collected. Passwords are stored only as bcrypt hashes.
- No personal documents or bank details stored on a public blockchain.
- Scheme information supported by official sources and verification dates.

## 🐳 Deployment, Docker & Demo Seed

A step-by-step hackathon walkthrough is in `docs/DEMO_SCRIPT.md`.

Run `cd backend && alembic upgrade head` once (or let the container entrypoint do it), then:

See `docs/DEPLOYMENT.md` for local setup, `docker compose up --build` (FastAPI + PostgreSQL 16),
scheduled reminder/change jobs, CI (`.github/workflows/ci.yml`), and the optional
`ALLOW_DEMO_SEED=true python -m app.seed_demo --confirm` demo account.

## 🧭 Running, Troubleshooting & Dev Builds

```bash
npm start          # Expo Go (scan the QR code)
npm run start:go   # explicit Expo Go
npm run web        # browser preview
npm run android    # Expo Go on an attached device/emulator
```
The repo ships no `android/`/`ios/` folders and no `expo-dev-client`, so it runs in **Expo Go**;
`npx expo start --dev-client` will warn that no development build is available (see
`docs/TROUBLESHOOTING.md`, including the SVG host-component crash fixed in `CircleProgress`).

**Voice input needs a development build.** `expo-speech-recognition` is a native module that Expo Go
does not bundle, so the app loads it lazily and falls back to text input (`npm run start:go` shows
"Voice input needs a development build…"). Everything else — including spoken replies via
`expo-speech` — works in Expo Go. For the microphone: `npx expo install expo-dev-client`,
`npx expo run:android`, `npx expo start --dev-client`.

**No `.env` is required for development.** `EXPO_PUBLIC_API_BASE_URL` always wins when set; otherwise
the app derives the backend from the Expo dev-server host (`http://<LAN-IP>:8000`), the browser origin
or the platform default (`10.0.2.2` on an Android emulator, `localhost` on the iOS simulator) — see
`src/config/apiBaseUrl.ts`. Settings shows which URL was chosen and why. Production builds must set the
variable explicitly.

## ⚠️ Important Limitations

- Live application and payment tracking depends on authorised government API integrations;
  the app provides a clearly-labelled citizen-entered SIMULATED tracker meanwhile.
- The payment-history feature is a **local SHA-256 hash chain**, not Polygon/Hyperledger or
  proof of bank payments; no documents or bank details are put on a chain.
- Reminders and sample timelines are indicative/derived from curated directory data, not
  official notices or service-level agreements.
- Password-reset delivery uses optional SMTP from environment variables; development logs
  the code locally and production refuses to leak it without a configured provider.
- Scheme eligibility and approval are determined by the relevant government authorities.

---

**Scheme Saathi – One Profile. Many Opportunities!**

*Making Government Benefits More Accessible to Everyone.*
