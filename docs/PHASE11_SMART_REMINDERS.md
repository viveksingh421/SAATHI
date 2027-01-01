# Phase 11 — Smart Reminders & Notification Preferences (Feature 3)

Personal, derived reminders for **upcoming deadlines, scheme renewals, expiring documents and
missing vault documents**, with user-editable notification preferences and an on-demand sweep.

> **Demo honesty:** reminders are generated from the curated scheme directory and the citizen's
> own saved schemes, tracked applications and encrypted vault metadata — never from live
> government portals. Indicative dates and renewal notes are explicitly labelled; only the
> scheme authority can confirm official deadlines, renewal rules or document acceptance.

## What was built

### Backend
| File | Responsibility |
|---|---|
| `backend/app/reminders/service.py` | Deterministic, idempotent reminder generation keyed by `dedupe_key`; owner-scoped list/read/all-read/dismiss. |
| `backend/app/reminders/router.py` | `/v1/reminders` endpoints, including `GET/PATCH /preferences`. |
| `backend/app/reminders/preferences.py` | Four persisted category switches (`deadlines`, `documents`, `eligibility`, `scheme_updates`) used by both reminders and Phase 7 change alerts. |
| `backend/app/reminders/jobs.py` | `python -m app.reminders.jobs --once` and optional in-process loop (`REMINDER_SCAN_INTERVAL_MINUTES`). |
| `Reminder`, `NotificationPreference` in `models.py` | Persisted reminders (read/dismiss state) and preferences. |

Reminder generation rules:
- **Deadline**: curated `deadlineDate` within `REMINDER_DEADLINE_WINDOW_DAYS` (45 by default) for
  saved schemes or tracked applications; marks `deadlineIsIndicative` explicitly.
- **Renewal**: scheme-directory benefits/eligibility mention renewal; labelled as an unverified
  planning note, not an official renewal notice.
- **Document expiry**: own VaultDocument with declared expiry within
  `REMINDER_DOCUMENT_EXPIRY_DAYS` (30) or status `expired`.
- **Missing documents**: `POST /v1/documents/checklist` comparison against the user's vault for
  saved/tracked schemes; labelled as a vault checklist, not an official deficiency notice.

### API
| Method | Path | Purpose |
|---|---|---|
| GET | `/v1/reminders` | Active reminders, unread count, notice and disclaimer |
| POST | `/v1/reminders/refresh` | Generate/update reminders now |
| POST | `/v1/reminders/read-all` | Mark all read |
| PATCH | `/v1/reminders/{id}/read` | Mark one read |
| DELETE | `/v1/reminders/{id}` | Dismiss (audited as `reminder_dismissed`) |
| GET / PATCH | `/v1/reminders/preferences` | Read/update `{ key, enabled }` |

### Mobile
- `src/services/reminderApi.ts`, `NotificationsScreen.tsx` — real reminders alongside Phase 7
  change alerts, category filters, refresh, mark-read, dismiss, and deep links to scheme detail,
  document checker, and document detail.
- `HomeScreen.tsx` — real reminder preview and unread bell indicator.
- `SettingsScreen.tsx` — switches now persist to `/v1/reminders/preferences` instead of local state.

## Verification
```bash
cd backend && python -m pytest tests/test_reminders.py -q   # 5 new tests
cd .. && npm run typecheck
```

## Demo journey
1. Save `Post-Matric Scholarship (SC)` from Discover, or add a tracked application.
2. Open **Notifications → Refresh reminders**: deadline, annual-renewal and missing-document
   reminders appear with INDICATIVE badges and official-portal guidance.
3. Toggle **Deadline alerts** off in Settings, then refresh again: deadline/renewal reminders
   disappear; re-enable to restore them.
