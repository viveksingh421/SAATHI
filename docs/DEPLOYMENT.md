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

## Free production backend (Render + Neon) — fixes “Backend not reachable” in the APK

A release APK cannot use your laptop: with `EXPO_PUBLIC_API_BASE_URL` empty it has no server to
talk to (the emulator-only `10.0.2.2` alias is never used in release bundles), so registration and
login fail. The free combo that works with this repo, no credit card required:

| Piece | Free service | Why |
|---|---|---|
| FastAPI web service | **Render Free Web Service** | Builds the root `Dockerfile`, gives a public `https://…onrender.com` URL. Sleeps after ~15 min idle (first request wakes it, ~30–60 s). |
| PostgreSQL database | **Neon Free** | Permanent free Postgres (1 GB/project, no expiry). Do **not** use Render’s free Postgres — it expires 30 days after creation. |

Do not use SQLite on Render free either: its filesystem is ephemeral, so accounts would vanish on
every restart/redeploy. Accounts live safely in Neon; only document-vault files kept on local disk
are lost on restart (expected on any free tier without a persistent disk).

### 1. Create the database (Neon)
1. Sign up free at <https://console.neon.tech> and create a project (Postgres).
2. Copy the connection string — it looks like `postgres://user:pass@ep-….aws.neon.tech/neondb?sslmode=require`.
   Paste it verbatim later; the backend normalises `postgres://` to the psycopg form itself.

Or use the Neon CLI (this repo is already linked — `neon.ts` is committed, the local `.neon`
link file is git-ignored):

```bash
npm i -g neon@latest   # or use npx neon@latest
neon login             # browser sign-in; in a headless/cloud sandbox use NEON_API_KEY
                       # from https://console.neon.tech/app/settings/api-keys instead —
                       # set it as an environment secret, never paste it into chat or git
neon env pull          # writes DATABASE_URL (pooled) + DATABASE_URL_UNPOOLED (direct)
                       # into .env.local (git-ignored; never commit or share it)
neon deploy            # applies neon.ts to the linked project/branch
```

The backend keeps its existing driver (SQLAlchemy + psycopg3 — correct for a long-lived
FastAPI server; the JS serverless driver is not used). App queries use the pooled string;
Alembic migrations automatically prefer `DATABASE_URL_UNPOOLED` when set.

### 2. Deploy the backend (Render)
The repo ships a `render.yaml` Blueprint, so this is mostly clicking through prompts:

1. Generate the two secrets locally (never commit them):
   ```bash
   python -c "import secrets; print(secrets.token_urlsafe(48))"   # JWT_SECRET (>= 32 chars)
   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"  # DOCUMENT_ENCRYPTION_KEY
   ```
   Save both somewhere safe — changing the encryption key later makes stored vault documents unreadable.
2. In Render: **New → Blueprint**, connect this GitHub repo, and confirm the `saathi-backend`
   service (Docker, free plan, health check `/health`). Enter `DATABASE_URL` (Neon), `JWT_SECRET`
   and `DOCUMENT_ENCRYPTION_KEY` when prompted, plus `DATABASE_URL_UNPOOLED` if `neon env pull`
   gave you one (used only for migrations). `APP_ENV=production`, `DB_AUTO_CREATE=false` and
   `EXPOSE_RESET_CODE=false` are already set by `render.yaml`; migrations run automatically in
   `backend/entrypoint.sh`, which now also honours Render’s injected `$PORT`.
3. Wait for the deploy, then verify from any browser:
   ```text
   https://<your-service>.onrender.com/health   →   {"status":"ok"}
   ```
   The first visit may take ~1 minute while the free instance wakes — that is normal, not an error.

### 3. Point the app at it and rebuild the APK (EAS)
`EXPO_PUBLIC_*` values are baked in at **build time**, and cloud builds do not upload your local
`.env` (it is git-ignored) — a build made in a fresh folder without the URL shows
“This build does not know where the Scheme Saathi server is” on the register screen.

So the URL now travels **with the repo**: the `preview` and `production` profiles in `eas.json`
set `EXPO_PUBLIC_API_BASE_URL` (the public Render URL — not a secret) and
`EXPO_PUBLIC_ENV=production` in their `env` blocks, and `app.config.ts` links the existing EAS
project via `extra.eas.projectId` (keystore + environment live there). If the backend ever moves
to a new URL, update both `eas.json` profile env values and rebuild — do not rely on remembering
`eas env:set` steps per machine.

```bash
eas login
eas build --platform android --profile preview   # internal APK for testing on your phone
eas build --platform android --profile production # store AAB when you are ready
```

Then install the **new** APK (the old one will still fail — it was built without a backend URL)
and register/login. In the app: **Settings** should show “Backend connected”.

> Local dev builds (Expo Go / `npm start`) do not need any of this: leave
> `EXPO_PUBLIC_API_BASE_URL` empty and the app derives `http://<your-LAN-IP>:8000`. That only
> works while the phone and the laptop are on the same network — it is not a substitute for the
> deployed backend above.
>
> Password-reset codes: in production the API never returns the code in its response (by design).
> Until SMTP is configured on the backend (`SMTP_HOST`/`SMTP_FROM` in Render env vars), use a fresh
> account’s registration/login to test — forgot-password delivery needs a mail provider.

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
