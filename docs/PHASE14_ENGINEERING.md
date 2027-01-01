# Phase 14 — Migrations, Tests, Lint & Device Alerts

Production-hardening pass on top of Phases 1–13. No product claims changed: everything
simulated stays labelled, and the new work is about being deployable and testable.

## 1. Alembic migrations (the database is now versioned)

Before: `Base.metadata.create_all()` was the only way to create tables, so an existing
PostgreSQL database could never pick up a new column.

Now:
```
backend/alembic.ini            # URL injected from app settings; never holds credentials
backend/migrations/env.py      # uses app.db Base + app.models metadata (no drift possible)
backend/migrations/versions/…  # baseline revision: all 22 tables + indexes
backend/entrypoint.sh          # container runs `alembic upgrade head`, then uvicorn
```

```bash
cd backend
alembic upgrade head                 # or: DATABASE_URL=postgresql+psycopg://… alembic upgrade head
alembic revision --autogenerate -m "add my column"
alembic downgrade base               # clean teardown
```

`DB_AUTO_CREATE` (default `true`) keeps the old behaviour for SQLite development and tests.
Production sets it to `false` (already done in `docker-compose.yml`) so schema changes can only
come from migrations.

Guarded by `backend/tests/test_migrations.py`:
- `test_upgrade_head_creates_every_table` — migrated schema equals ORM metadata;
- `test_migrations_match_models` — autogenerate is a no-op (no model changed without a revision);
- `test_downgrade_base_drops_schema` — the baseline is reversible.

CI additionally upgrades, downgrades and re-upgrades a **real PostgreSQL 16** service.

## 2. Mobile unit tests (Jest)

Before: the mobile app was only typechecked.

Now `jest` + `babel-jest` (using the existing `babel-preset-expo`) with tests in
`src/**/__tests__/*.test.ts`, run with `npm test`:

| Suite | Covers |
|---|---|
| `validation.test.ts` | Indian mobile normalisation, name/email/mobile/password rules |
| `viewHelpers.test.ts` | deadline countdown + "indicative" labels, verification badges, document date/size/currency formatting, assistant labels & speech locales |
| `reminderSchedule.test.ts` | device-alert planning: 09:00 fire time, read/undated/past reminders skipped, ordering, de-duplication, cap, stale-identifier logic |

Pure logic only — no native modules are imported, so the suite runs in CI without a device.

## 3. Lint

`backend/pyproject.toml` configures **ruff** (`E, F, I, B, UP, C4, SIM`) and `ruff==0.13.2` is
pinned in `backend/requirements.txt`, so the lint step works in a fresh environment with nothing
extra installed. The whole backend is clean (`python -m ruff check .` → *All checks passed*), and
CI fails on regressions. CI invokes tools as `python -m ruff` / `python -m pytest` so it always
uses the interpreter that the install step populated.

## 4. Device (local) reminder notifications

Reminders were previously in-app only.

- `src/utils/reminderSchedule.ts` — pure planner: unread + dated reminders fire at 09:00 local on
  their due date, nearest first, de-duplicated, capped at 20. Past-dated and undated reminders are
  **not** fired rather than invented.
- `src/services/localNotifications.ts` — expo-notifications integration: single permission
  request, Android `saathi-reminders` channel, stable `saathi-reminder-<id>` identifiers so a
  re-sync replaces instead of duplicating, and best-effort cancellation.
- `NotificationsScreen` syncs on load and on **Refresh reminders**, and shows whether alerts are
  scheduled, unavailable (web) or blocked by denied permission — the inbox always stays complete.
- `useAuth.signOut()` cancels our pending notifications so a shared device never shows the
  previous citizen's reminders.
- `app.config.ts`: `expo-notifications` plugin, `POST_NOTIFICATIONS`/`VIBRATE` Android permissions.

Honesty notes: these are **local device notifications scheduled from data the app already has**.
There is no push server, no SMS and no email delivery; if the OS denies permission, the citizen
simply sees reminders in the app. Nothing is sent to a third party.

## 5. CI

`.github/workflows/ci.yml`:
1. **backend** — install deps, install Tesseract (so OCR paths are exercised for real), `python -m ruff check .`,
   `pytest -q`;
2. **migrations** — PostgreSQL 16 service, `alembic upgrade head`, `downgrade base`, `upgrade head`;
3. **mobile** — `npm ci`, `npm run typecheck`, `npm test -- --ci`.

Every tool a CI step calls is pinned in a manifest that the same job installs
(`backend/requirements.txt`, `package-lock.json`); a fresh-venv run of
`pip install -r backend/requirements.txt && python -m ruff check . && python -m pytest -q`
is the local equivalent of the backend job.

## Verification

```bash
cd backend && python -m ruff check . && python -m pytest -q   # 171 passed
cd .. && npm run typecheck && npm test                        # 27 passed
```

## Still open (unchanged, honest)

Live government/DBT feeds, official SLAs, SMS/email/push-server delivery, public-chain anchoring,
and full UI end-to-end (Detox/Maestro) coverage remain future work. The mobile suite tests logic,
not rendered screens.
