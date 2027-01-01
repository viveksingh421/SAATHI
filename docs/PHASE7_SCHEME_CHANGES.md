# Phase 7 — Scheme Change Impact Detector

Feature 7 of the Scheme Saathi master specification: monitor scheme information, compare old
and new requirements, identify affected users, explain what changed, notify them, and suggest
a next action.

> **Demo honesty:** No official scheme-change feed is connected. All updates in `backend/app/changes/sample_updates.py`
> are **clearly labelled SIMULATED sample records** (`simulated: true`, `verificationStatus: "sample"`)
> derived from `data/schemes.json`. They are not government announcements. Every API response and
> screen reminds the citizen to confirm current rules on the official portal.

## What was built

### Backend (`backend/app/changes/`)
| File | Responsibility |
|---|---|
| `sample_updates.py` | 4 curated sample updates (income cap + document rule, fixed deadline, benefit + document rule, e-KYC record) with `before`/`after` diffs, `impactRules`, official source link, published/effective dates and `suggestedNextAction`. |
| `detector.py` | Consent-gated, explainable impact evaluation: relevance via saved/viewed scheme + `matching.score_scheme`, rule-level checks against consented portfolio facts (`EngineFacts`) and vault document categories/status, severity (`high`/`medium`/`low`), persisted `SchemeChangeNotification` rows, read/dismiss transitions. |
| `jobs.py` | `run_once()` scans all active consented users and persists new/updated alerts; optional in-process periodic loop (`CHANGE_MONITOR_INTERVAL_MINUTES`) or external cron invocation `python -m app.changes.jobs --once`. |
| `router.py` | `/v1/scheme-changes` REST endpoints. |

`SchemeChangeNotification` in `backend/app/models.py` stores one row per `(user_id, update_id)`,
including severity, read/dismiss status, generated reasons and next action. Read/dismiss state
survives refreshes; rows for updates no longer relevant to a user are removed. Tables are created
via SQLAlchemy `Base.metadata.create_all` on startup (the same migration strategy used by Phases 1–6).

### Privacy rules
- Personalised detection requires `scheme_matching` consent (`build_engine_profile`). Without it,
  `/impact` returns `matchingEnabled: false`, no items, and a consent notice; no portfolio data is read.
- Incomplete profiles never receive `high` severity — explanations are capped at `medium` and labelled preliminary.
- Vault integration reads only category and verification status (never file contents). The public
  feed contains zero citizen data.
- Notifications are owner-scoped: reading/dismissing another user's notification returns 404.

### API
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/v1/scheme-changes` | No | Sample update feed; optional `scheme_id`, `change_type` filters |
| GET | `/v1/scheme-changes/{update_id}` | No | One sample update |
| GET | `/v1/scheme-changes/impact` | Yes | Personalised alerts, `unreadCount`, `highCount`, notices & disclaimer |
| POST | `/v1/scheme-changes/refresh` | Yes | Recompute alerts and return the same payload |
| PATCH | `/v1/scheme-changes/notifications/{id}/read` | Yes | Mark one alert read |
| POST | `/v1/scheme-changes/notifications/read-all` | Yes | Mark all unread alerts read |
| DELETE | `/v1/scheme-changes/notifications/{id}` | Yes | Dismiss one alert |

### Frontend (`src/`)
- `services/changeApi.ts`, `services/endpoints.ts`, `hooks/useSchemeChanges.ts` — typed API client
  and focus-aware hook with `refresh`, `markRead`, `markAllRead`, `dismiss`.
- `screens/main/SchemeChangesScreen.tsx` — **Scheme change notifications** screen: SIMULATED banner,
  consent gate, "Affecting you" vs "All sample updates", severity filters, expandable cards with
  **Before → After** diff, "Why this matters for you", suggested next step, official source and
  last-verified date, mark-read/dismiss, and deep link into Scheme Detail.
- Wired from **Home** (scheme change alert card), **Notifications** (real change alerts replace the
  static sample "Scheme Update" entry + hub card), and **Profile** (menu item).

## Running & verifying

```bash
# Backend
cd backend && python -m pytest tests/test_scheme_changes.py -q   # 9 new tests
cd backend && python -m pytest -q                                 # full suite (134 tests)
cd backend && python -m app.changes.jobs --once                   # manual scan

# Frontend
npm run typecheck
```

## Demo journey (Feature 7)
1. Register and complete a portfolio with `scheme_matching` consent (e.g. SC student, income ₹2,20,000).
2. Open **Home → Scheme change alerts** (or **Notifications → Scheme change detector**).
3. See the high-impact sample alert for `nsp-post-matric`: income ceiling ₹2.5 lakh → ₹2 lakh and a
   recent income certificate; tap to expand the before/after diff and the personal explanation.
4. Press **Check now** to recompute, **Mark all read**, or tap **View scheme** to open the official
   source details. Switch to **All sample updates** to inspect every sample rule change.

## Limitations
- Sample updates are static; connecting an official change feed or scraper requires authorised sources.
- The in-process scheduler is development-only; production should run `python -m app.changes.jobs --once`
  from an external scheduler against PostgreSQL.
- Impact scoring is indicative (rule + profile comparison), not an eligibility decision or legal advice.
