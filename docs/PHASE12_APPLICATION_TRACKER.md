# Phase 12 — Application & Payment Tracker (Feature 5)

A functional, backend-backed **citizen-entered SIMULATED tracker** replacing the old
hard-coded application list. Citizens record the reference, submission date and stage they
see on their own acknowledgement or portal; the app never claims a live government feed.

> **Demo honesty:** every tracked application and every self-reported payment entry is
> labelled `simulated: true`. `/v1/payments/events` remains empty with an honest notice until
> authorised DBT/payment APIs exist. Self-reported payment entries are explicitly marked
> `isVerified: false` ("not a verified bank credit").

## What was built

### Backend (`backend/app/tracking/`)
- `TrackedApplication` and `TrackedPayment` models with owner-scoped queries, strict Pydantic
  contracts, date/amount validation, and rejection of OTPs, passwords, banking PINs and
  Aadhaar numbers.
- Derived `stageLabel`, `progress`, `stageTrace`, official source label/URL from the curated
  directory, and `paymentCount`.
- Audit trail via `DocumentEvent` (`tracked_app_created`, `tracked_app_updated`,
  `tracked_app_deleted`, `tracked_payment_added`, `tracked_payment_deleted`).
- Creating/updating/deleting a tracked application refreshes Feature 3 reminders.

### API
| Method | Path | Purpose |
|---|---|---|
| GET / POST | `/v1/tracking/applications` | List or create a tracked application |
| GET / PATCH / DELETE | `/v1/tracking/applications/{id}` | Read, update stage/details, delete (owner only) |
| GET / POST | `/v1/tracking/payments` | List or record a self-reported simulated payment (`acknowledged_simulated: true` required) |
| DELETE | `/v1/tracking/payments/{id}` | Delete one self-reported entry |
| GET | `/v1/payments/events` | Verified events only — empty until live integrations are authorised |

### Mobile
- `src/services/trackingApi.ts`, `TrackedApplicationFormScreen.tsx`,
  `ApplicationDetailScreen.tsx`, `ApplicationsScreen.tsx`, `HomeScreen.tsx`.
- **My Applications**: summary counts, filters, add/edit forms, "Load 3 demo entries" button
  that creates clearly-labelled illustrative records from `src/data/applications.ts`,
  loading/empty/error states, and a payment-history demo entry point.
- **Application Detail**: stage timeline, reference, notes, official portal link, update stage,
  pre-filled **Delay & grievance** handoff (Feature 10), rejection analysis, payment
  history demo, and delete confirmation.

## Verification
```bash
cd backend && python -m pytest tests/test_tracking.py -q   # 4 new tests
cd .. && npm run typecheck
```

## Demo journey
1. Open **My Applications → Load 3 demo entries** (or **Add application** and enter your own
   reference, date and stage).
2. Tap an application to see its stage timeline and update the stage.
3. Press **Check delay & prepare a draft** — the Feature 10 case form opens pre-filled.
4. Press **Open payment history demo** to link the case to Feature 6's local ledger.
