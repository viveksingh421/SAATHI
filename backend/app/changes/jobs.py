"""Scheduled backend job for the Scheme Change Impact Detector.

Run once from the command line:

    cd backend && python -m app.changes.jobs --once

Or set `CHANGE_MONITOR_INTERVAL_MINUTES` (> 0) to enable the lightweight in-process
periodic scan started by the FastAPI lifespan. In production, run `--once` from a real
scheduler (cron / systemd timer / Celery beat) against PostgreSQL instead of relying on
the in-process loop, which only scans the process that owns it.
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
from .detector import refresh_user_notifications

logger = logging.getLogger("saathi.changes")


def run_once(db: Session | None = None) -> dict:
    """Scan active, consented users and persist any new/updated impact alerts."""
    own_session = db is None
    session = db or SessionLocal()
    try:
        users = list(session.scalars(select(User).where(User.is_active.is_(True))).all())
        notified = 0
        for user in users:
            try:
                if refresh_user_notifications(session, user):
                    notified += 1
            except Exception:  # pragma: no cover - keep the batch running on one bad profile
                logger.exception("Change impact scan failed for user %s", user.id)
                session.rollback()
        return {"users_checked": len(users), "users_updated": notified}
    finally:
        if own_session:
            session.close()


async def _loop(interval_minutes: int) -> None:
    while True:
        await asyncio.sleep(interval_minutes * 60)
        try:
            result = await asyncio.to_thread(run_once)
            logger.info("Scheme change monitor: %s", result)
        except Exception:  # pragma: no cover
            logger.exception("Scheme change monitor iteration failed")


_task: asyncio.Task | None = None


def start_monitor() -> None:
    global _task
    interval = get_settings().change_monitor_interval_minutes
    if interval <= 0 or _task is not None:
        return
    _task = asyncio.create_task(_loop(interval), name="scheme-change-monitor")
    logger.info("Scheme change monitor started (every %s minutes)", interval)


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
    parser = argparse.ArgumentParser(description="Run the Scheme Change Impact Detector once.")
    parser.parse_args()
    print(run_once())
