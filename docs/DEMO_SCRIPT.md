# Scheme Saathi — 7-Minute Hackathon Demo Script

Everything below runs entirely on the curated directory in `data/schemes.json`, the SQLite/
PostgreSQL database and local demo services. **No live government, DBT, SMS or blockchain
network is contacted**, and the app says so on-screen wherever a record is simulated.

## 0. Setup (before you present)
```bash
# terminal 1 — backend
cd backend && cp .env.example .env          # fill JWT_SECRET (+ SMTP/keys if you have them)
uvicorn app.main:app --host 0.0.0.0 --port 8000
# terminal 2 — mobile
npm install && npm run web                  # EXPO_PUBLIC_API_BASE_URL=http://localhost:8000
# optional demo account (clearly labelled simulated data)
cd backend && ALLOW_DEMO_SEED=true python -m app.seed_demo --confirm
```

## 1. Profile → Recommendations (Features 1, 2)
Sign up, complete onboarding (state, income, category, education) and give the two required
consents. Home shows the profile completeness ring and ranked scheme matches **with reasons**.

## 2. Schemes & comparison (Features 4, 8)
Open **Discover**, filter by category, open a scheme, save it. Try **Compare** on two schemes and
**Smart Autofill** on the application checklist (pre-filled from the profile, never submitted
automatically).

## 3. Reminders (Feature 3)
**Notifications → Refresh reminders.** Deadline, renewal and missing-document reminders appear
with *INDICATIVE* labels and official-portal guidance. Open **Settings**, switch **Deadline
alerts** off, refresh again — those reminders and matching change alerts disappear (persisted
server-side), then switch back on.

## 4. Documents & OCR (Features 6, 7 in-app)
Upload a PDF/image to the **Document vault** with the AI-reading consent ticked. Show that only
metadata and expiry are surfaced, and that unreadable files report *Unable to verify* instead of
guessing.

## 5. Application tracker (Feature 5)
**My Applications → Load 3 demo entries** (or add your own reference/date/stage). Open one to see
the stage timeline, official reference, and the **SIMULATED** notice. Update the stage.

## 6. Delay, grievance, rejection (Features 9, 10)
From the tracked application press **Check delay & prepare a draft** — the case opens pre-filled.
Show the *not an official finding* banner, the draft requiring explicit approval, and the fact
that nothing is submitted automatically. Run **Rejection analysis** on a rejection letter.

## 7. Payment history demo (Feature 6)
**My Applications → Open payment history.** Append a simulated event twice: point out `prevHash`
linking to the first event's `hash`, the *Chain intact* badge, and `GET
/v1/payments/ledger/verify`. Explain: local SHA-256 chain, **not** a public blockchain, **not**
proof of a bank credit, and no bank details or documents on-chain. Self-reported entries are
marked *UNVERIFIED DEMO*.

## 8. AI assistant (Feature 5 of the spec)
Ask "Am I eligible for Post-Matric Scholarship?" — the assistant answers from the curated
directory via RAG and shows its sources; with no Gemini key it still answers from local data.

## Talking points (honesty)
- Live portal status, DBT credits, official SLAs, SMS/email delivery and public-chain anchoring
  need external authorisation; they are simulated **and labelled**, never faked.
- Everything personal is owner-scoped, audited, and OTPs/passwords/PINs/Aadhaar numbers are
  rejected at the API boundary.
