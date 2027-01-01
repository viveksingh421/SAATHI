# Running & Deploying Scheme Saathi

## Local development (SQLite)
```bash
# Backend
python3 -m venv .venv && .venv/bin/pip install -r backend/requirements.txt
cd backend && cp .env.example .env
.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Mobile (Expo) — separate terminal, repository root
npm install
cp .env.example .env   # set EXPO_PUBLIC_API_BASE_URL to your backend URL
npm run web            # or npm run android / npm start
```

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

## CI
`.github/workflows/ci.yml` runs `pytest -q` in `backend/` and `npm run typecheck` at the root
on pushes to `main` and pull requests.
