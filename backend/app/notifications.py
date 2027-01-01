"""Delivery of one-time password-reset codes.

If SMTP_HOST and SMTP_FROM are configured (credentials only from environment variables),
the code is emailed via SMTP. Otherwise, in development the code is written to the server
log so the flow can be exercised end-to-end; in production nothing is logged and no code
is returned, so a real provider must be configured.
"""

from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage

from .config import get_settings
from .models import User

logger = logging.getLogger("saathi.auth")


def deliver_reset_code(user: User, code: str) -> bool:
    settings = get_settings()
    if settings.smtp_host.strip() and settings.smtp_from.strip():
        message = EmailMessage()
        message["Subject"] = "Scheme Saathi — password reset code"
        message["From"] = settings.smtp_from
        message["To"] = user.email
        message.set_content(
            f"Hello {user.full_name},\n\n"
            f"Your Scheme Saathi password reset code is {code}. "
            f"It expires in {settings.reset_code_minutes} minutes.\n\n"
            "If you did not request this, you can ignore this message.\n"
            "Scheme Saathi will never ask for your OTP, banking PIN or portal password."
        )
        try:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as client:
                client.starttls()
                if settings.smtp_user:
                    client.login(settings.smtp_user, settings.smtp_password)
                client.send_message(message)
            return True
        except Exception:
            logger.exception("SMTP delivery failed for password reset")
            return False

    if settings.is_production:
        logger.error(
            "Password reset requested but no SMTP provider is configured; no code delivered."
        )
        return False

    logger.warning("[DEV ONLY] Password reset code for %s is %s", user.email, code)
    return True
