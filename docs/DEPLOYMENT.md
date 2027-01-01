# Running & Deploying Scheme Saathi

## Local development (SQLite)
```bash
# Backend
python3 -m venv .venv && .venv/bin/pip install -r backend/requirements.txt
cd backend && cp .env.example .env
.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Mobile (Expo) — separate terminal, repository root
npm install
cp .env.example .env   # optional in dev: the app derives the backend URL when it is empty
npm run web            # or npm run android / npm start
```

## Database migrations (Alembic)
The schema is versioned in `backend/migrations/`. Run these from `backend/`:
```bash
alembic upgrade head                 # apply all revisions
alembic revision --autogenerate -m "describe change"   # after editing app/models.py
alembic downgrade base               # tear everything down
```
`DATABASE_URL` / `backend/.env` decides the target, so the same commands work on SQLite and
PostgreSQL. The container entrypoint runs `alembic upgrade head` before starting uvicorn.

`DB_AUTO_CREATE=true` (default) keeps `create_all` for SQLite development and tests. Set it to
`false` in production — Compose already does — so schema changes can only come from migrations.

## Docker Compose (PostgreSQL + backend)
```bash
cp backend/.env.example backend/.env
# Set JWT_SECRET and DOCUMENT_ENCRYPTION_KEY (generate with commands in .env.example),
# plus POSTGRES_PASSWORD. Never commit .env.
docker compose up --build
# API: http://localhost:8000  (docs at /docs in non-production)
```
The `db` service uses PostgreSQL 16 and persists data in the `saathi_pgdata` volume; encrypted
vault files persist in `saathi_vault`. For production set `APP_ENV=production`,
`EXPOSE_RESET_CODE=false`, and configure `SMTP_HOST` / `SMTP_FROM` for password resets.

## Optional scheduled jobs
The FastAPI lifespan can run lightweight in-process loops when
`CHANGE_MONITOR_INTERVAL_MINUTES` and `REMINDER_SCAN_INTERVAL_MINUTES` are > 0. In production,
leave them at `0` and run from a real scheduler against PostgreSQL:
```bash
cd backend
python -m app.changes.jobs --once
python -m app.reminders.jobs --once
```

## SIMULATED demo seed
Creates one demo citizen with 3 clearly-labelled tracked applications, 5 reminders, a
self-reported payment entry and 2 local ledger events. Refused unless explicitly enabled:
```bash
cd backend
ALLOW_DEMO_SEED=true python -m app.seed_demo --confirm
```
`DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` are optional env overrides; if no password is
set, a random one is generated and printed once. The script is a no-op if the user already
exists. Never use demo credentials in production.

## Tests & CI
```bash
cd backend && python -m ruff check . && python -m pytest -q   # lint + backend suite
cd .. && npm run typecheck && npm test    # mobile types + Jest suites
scripts/auth-e2e/run.sh                   # optional: auth flow against a running API
```
`.github/workflows/ci.yml` runs three jobs on pushes to `main` and on pull requests: backend
(ruff + pytest with Tesseract installed), migrations (PostgreSQL 16 service, upgrade → downgrade →
upgrade), and mobile (`npm ci`, typecheck, Jest).

## Device notifications
Reminder alerts are **local** OS notifications scheduled by the app from backend reminders
(09:00 on the due date, unread only, max 20). They need the notification permission granted on the
device; on web or when permission is denied the app falls back to the in-app inbox. There is no
push server, SMS or email channel, and nothing is sent to a third party.
