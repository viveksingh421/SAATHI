# 🇮🇳 Scheme Saathi - One Profile. Many Opportunities!!

**AI-Powered Government Scheme & Scholarship Assistance Platform**

Scheme Saathi is an intelligent mobile application designed to help citizens discover suitable government schemes and scholarships, check eligibility, manage documents, and track applications and payments through AI-powered assistance.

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
cd backend && pytest -q   # 77 auth, portfolio and scheme tests
cd .. && npx tsc --noEmit
```

### Known limitations
- Recommendations are indicative only; no eligibility or approval is ever asserted.
- Payments: no DBT integration is connected, so the dashboard shows an explicit empty notice.
- Portfolio and discovery screens have not been run on a device yet.
- Database schema changes are applied with `create_all`. Migrations are needed before production.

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

All screens are reachable through navigation with no dead buttons. Application statuses and AI
replies are clearly labelled as **simulated/illustrative** until live government APIs are connected.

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

## ⚠️ Important Limitations

- Live application and payment tracking depends on authorised government API integrations.
- Blockchain records provide tamper evidence, not independent proof of bank payments.
- Demo tracking statuses are labelled as simulated where live integrations are unavailable.
- Scheme eligibility and approval are determined by the relevant government authorities.

---

**Scheme Saathi – One Profile. Many Opportunities!**

*Making Government Benefits More Accessible to Everyone.*
