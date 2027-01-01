# Phase 10 — Delay & Grievance Assistance

Feature 10: check whether an application appears to be taking longer than an indicative timeline,
show official helpdesk/grievance channels from the curated scheme directory, and prepare editable
follow-up or grievance drafts that the citizen reviews, approves and submits **themselves**.

> **Demo honesty:** `data/schemes.json` has no official processing-time/SLA fields. Therefore all
> built-in timelines (`SAMPLE_TIMELINES`) are **SIMULATED sample indicators, not official service
> levels**. A citizen can enter `official_expected_days` copied from their own acknowledgement or
> portal; that check uses `basis: "user_supplied_official"`, `simulated: false`. Every assessment
> carries `isOfficialFinding: false`, an explicit disclaimer, and official directory channels only.
> Drafts are never sent anywhere: `approvalRequired: true`, `submitted: false`, and approval only
> records the citizen's acknowledgement in the audit log.

## What was built

### Backend (`backend/app/grievance/`)
| File | Responsibility |
|---|---|
| `timelines.py` | 21 clearly-labelled SIMULATED sample timelines, `SIMULATED_NOTICE`, `DISCLAIMER`, terminal stages (`approved`, `payment_completed`, `rejected`), and official directory channels derived only from curated scheme records. |
| `schemas.py` | Strict Pydantic contracts (`CaseIn`, `DraftIn`, `DraftPatchIn`, `ApproveIn`): valid stage literal, no future submission date, `1..730` official days, no unknown fields. |
| `service.py` | Delay assessment (`closed`, `no_timeline`, `within_expected`, `may_be_delayed`, `delayed_against_timeline`), draft composition from citizen-confirmed case facts + scheme directory only, secret rejection (OTP / password / PIN), owner-scoped CRUD, approval with `DocumentEvent(event_type="grievance_approved")` audit entry. Editing an approved draft resets it to `draft`. |
| `router.py` | `/v1/grievance` REST endpoints. |

`GrievanceDraft` in `backend/app/models.py` stores the draft, the case and assessment snapshot,
channels and approval timestamp. No credentials, OTPs, banking PINs or government-portal logins are
ever requested or stored.

### API
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/v1/grievance/timelines` | Public | SIMULATED sample indicators and notice |
| GET | `/v1/grievance/channels?scheme_id=` | Public | Official directory channels |
| POST | `/v1/grievance/check-delay` | JWT | `{ scheme_id, application_reference?, submitted_on, stage, official_expected_days?, official_source_note? }` → assessment |
| POST | `/v1/grievance/drafts` | JWT | `{ case, draft_type, citizen_name?, extra_details? }` → editable draft |
| GET | `/v1/grievance/drafts` | JWT | User's saved draft summaries |
| GET | `/v1/grievance/drafts/{id}` | JWT | Full draft (owner only; 404 for others) |
| PATCH | `/v1/grievance/drafts/{id}` | JWT | Edit `subject` / `body`; resets approval |
| POST | `/v1/grievance/drafts/{id}/approve` | JWT | `{ acknowledged: true }` → audit event; still `submitted: false` |
| DELETE | `/v1/grievance/drafts/{id}` | JWT | Delete one draft |

### Mobile (`src/`)
- `services/grievanceApi.ts`, `services/endpoints.ts`, `screens/main/GrievanceAssistanceScreen.tsx` —
  **Delay & grievance** screen: scheme picker with SIMULATED sample badge, reference, submission
  date, stage, optional official acknowledgement timeline, case validation, assessment card with
  honest badges and facts, editable follow-up/grievance draft with save/approve/delete, official
  channel links (https only), disclaimer, and saved drafts list.
- Entry points: **My Applications**, **Application Detail** (pre-fills the case from the selected
  illustrative application), and **Help & Support** (topic + FAQ).
- The placeholder "Prepare a grievance draft" dialog in Application Detail now opens the real,
  backend-backed Feature 10 screen.

## Verification
```bash
cd backend && python -m pytest tests/test_grievance.py -q   # 8 new tests
cd backend && python -m pytest -q                           # 155 total
cd .. && npm run typecheck
```

## Demo journey (Feature 10)
1. Open **My Applications → Check delay & prepare a draft**, or open an application and press
   **Check delay & prepare a draft** (case details are pre-filled).
2. Enter a submission date 80 days ago with stage **Under review**. Leave official expected days
   empty to see the SIMULATED sample comparison (`delayed_against_timeline`,
   `basis: "sample_indicative"`, `isOfficialFinding: false`).
3. Enter `90` in **Official expected days** (from your acknowledgement) and check again: the result
   becomes `within_expected` with `basis: "user_supplied_official"`.
4. Press **Follow-up draft** or **Grievance draft**, edit the subject and body, then tick the
   acknowledgement and press **Record my approval**. The draft is marked approved in the audit log
   and still shows **not submitted**; copy it and submit it yourself via the official portal link.

## Limitations
- Sample timelines are demonstration values, not official SLAs; real processing times vary by
  state, cycle and verification load. Always confirm with the scheme authority.
- There is no live portal status integration, no automatic filing, and no live payment tracking;
  assessments compare only dates entered by the citizen.
- Official channels come from the curated scheme directory; district/local grievance officers not
  listed there should be looked up on the citizen's acknowledgement or official portal.
