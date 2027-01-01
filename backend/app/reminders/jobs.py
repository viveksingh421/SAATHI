"""Scheduled reminder sweep for Feature 3.

Run once from the command line:

    cd backend && python -m app.reminders.jobs --once

Or set `REMINDER_SCAN_INTERVAL_MINUTES` (> 0) to enable the lightweight in-process
loop started by the FastAPI lifespan. In production, run `--once` from a real scheduler
(cron / systemd timer / Celery beat) against PostgreSQL.
"""

from __future__ import annotations

import argparse
import asyncio
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import SessionLocal
from ..models import User
from .service import generate_reminders

logger = logging.getLogger("saathi.reminders")


def run_once(db: Session | None = None) -> dict:
    own_session = db is None
    session = db or SessionLocal()
    try:
        users = list(session.scalars(select(User).where(User.is_active.is_(True))).all())
        created = updated = removed = 0
        for user in users:
            try:
                res = generate_reminders(session, user)
                created += res["created"]
                updated += res["updated"]
                removed += res["removed"]
            except Exception:  # pragma: no cover - keep the batch running
                logger.exception("Reminder sweep failed for user %s", user.id)
                session.rollback()
        return {"users_checked": len(users), "created": created, "updated": updated, "removed": removed}
    finally:
        if own_session:
            session.close()


async def _loop(interval_minutes: int) -> None:
    while True:
        await asyncio.sleep(interval_minutes * 60)
        try:
            result = await asyncio.to_thread(run_once)
            logger.info("Reminder sweep: %s", result)
        except Exception:  # pragma: no cover
            logger.exception("Reminder sweep iteration failed")


_task: asyncio.Task | None = None


def start_monitor() -> None:
    global _task
    interval = get_settings().reminder_scan_interval_minutes
    if interval <= 0 or _task is not None:
        return
    _task = asyncio.create_task(_loop(interval), name="reminder-sweep")
    logger.info("Reminder sweep started (every %s minutes)", interval)


async def stop_monitor() -> None:
    global _task
    if _task is not None:
        _task.cancel()
        try:
            await _task
        except asyncio.CancelledError:
            pass
        _task = None


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    parser = argparse.ArgumentParser(description="Run the smart reminder sweep once.")
    parser.parse_args()
    print(run_once())
