"""Create one clearly-labelled SIMULATED demo account for the hackathon walkthrough.

Run:
    cd backend && ALLOW_DEMO_SEED=true python -m app.seed_demo --confirm

Refused unless ALLOW_DEMO_SEED=true AND --confirm are both provided (extra guard in
production). The password comes from DEMO_USER_PASSWORD or is generated randomly and
printed once. No credentials are hardcoded in the repository.
"""

from __future__ import annotations

import argparse
import secrets
from datetime import date, timedelta

from sqlalchemy import select

from .blockchain import service as ledger_service
from .blockchain.schemas import LedgerEventIn
from .changes.detector import refresh_user_notifications
from .config import get_settings
from .db import SessionLocal, init_db
from .models import ConsentRecord, SavedScheme, TrackedApplication, TrackedPayment, User
from .reminders.service import generate_reminders
from .security import hash_password
from .tracking import service as tracking_service
from .tracking.schemas import ApplicationCreateIn, PaymentCreateIn

POLICY_VERSION = "demo-1.0"


def seed_demo(confirm: bool, password: str | None = None) -> dict:
    settings = get_settings()
    if not (confirm and settings.blockchain_mode.strip().lower() == "local_demo"):
        raise RuntimeError("Demo seed requires local_demo mode.")
    init_db()
    email = settings.demo_user_email.strip().lower()
    raw_password = password or settings.demo_user_password or secrets.token_urlsafe(12)

    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == email))
        if existing is not None:
            return {"created": False, "email": email, "password": None,
                    "note": "Demo user already exists; nothing was changed."}

        user = User(
            full_name="Aarav Demo",
            email=email,
            mobile=secrets.token_hex(5)[:10],
            password_hash=hash_password(raw_password),
            state="Maharashtra",
            district="Pune",
            onboarding_completed=True,
            terms_accepted_at=date.today(),
            privacy_accepted_at=date.today(),
        )
        db.add(user)
        db.flush()
        for purpose in ("portfolio_storage", "sensitive_data", "scheme_matching", "document_storage"):
            db.add(ConsentRecord(user_id=user.id, purpose=purpose, granted=True, policy_version=POLICY_VERSION))
        for scheme_id in ("nsp-post-matric", "pm-kisan"):
            db.add(SavedScheme(user_id=user.id, scheme_id=scheme_id))
        db.commit()

        today = date.today()
        created_apps = {}
        for scheme_id, ref, days_ago, stage in (
            ("nsp-post-matric", "NSP-2026-MH-DEMO01", 80, "under_review"),
            ("pm-kisan", "PMK-MH-DEMO02", 40, "payment_processing"),
            ("pmjay", "PMJ-MH-DEMO03", 12, "submitted"),
        ):
            app = tracking_service.create_application(db, user, ApplicationCreateIn(
                scheme_id=scheme_id,
                application_reference=ref,
                submitted_on=today - timedelta(days=days_ago),
                stage=stage,  # type: ignore[arg-type]
                benefit_amount="Demo entry — not a live status",
                notes="Illustrative SIMULATED demo record; not fetched from any government portal.",
            ))
            created_apps[scheme_id] = app["id"]

        tracking_service.create_payment(db, user, PaymentCreateIn(
            scheme_id="pm-kisan",
            application_id=created_apps["pm-kisan"],
            amount_inr=6000,
            paid_on=today - timedelta(days=5),
            reference="DEMO-SELF-REPORTED",
            note="Self-reported demo entry, not a verified bank credit.",
            acknowledged_simulated=True,
        ))
        ledger_service.append_event(db, user, LedgerEventIn(
            scheme_id="pm-kisan",
            amount_inr=6000,
            event_date=today - timedelta(days=5),
            reference="DEMO-SELF-REPORTED",
            acknowledged_simulated=True,
        ))
        ledger_service.append_event(db, user, LedgerEventIn(
            scheme_id="nsp-post-matric",
            amount_inr=12000,
            event_date=today - timedelta(days=2),
            reference="DEMO-SELF-REPORTED-2",
            acknowledged_simulated=True,
        ))
        reminders = generate_reminders(db, user)
        refresh_user_notifications(db, user)
        return {
            "created": True,
            "email": email,
            "password": raw_password,
            "trackedApplications": len(created_apps),
            "reminders": reminders["total"],
            "notice": "All demo records are SIMULATED and clearly labelled; no live government data was used.",
        }


def main() -> None:
    import logging
    import os

    logging.basicConfig(level=logging.INFO)
    parser = argparse.ArgumentParser(description="Seed a SIMULATED demo account for Scheme Saathi.")
    parser.add_argument("--confirm", action="store_true", help="Explicit confirmation for demo seeding")
    args = parser.parse_args()

    settings = get_settings()
    if not os.environ.get("ALLOW_DEMO_SEED", "").lower() in ("true", "1", "yes"):
        raise SystemExit("Set ALLOW_DEMO_SEED=true to enable demo seeding.")
    if settings.is_production and not args.confirm:
        raise SystemExit("Production demo seeding requires --confirm as well as ALLOW_DEMO_SEED=true.")

    result = seed_demo(args.confirm)
    if result["created"]:
        print("Demo account created:")
        print(f"  Email:    {result['email']}")
        print(f"  Password: {result['password']} (shown once)")
        print(f"  {result['trackedApplications']} simulated applications, "
              f"{result['reminders']} reminders, 2 local ledger events")
    else:
        print(result["note"])


if __name__ == "__main__":
    main()
