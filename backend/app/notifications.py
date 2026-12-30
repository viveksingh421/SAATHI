"""Delivery of one-time password-reset codes.

No SMS/email provider is integrated yet. In development the code is written to the server log
so the flow can be exercised end-to-end. In production nothing is logged and the code must be
delivered by a real provider (wire it in `deliver_reset_code`).
"""

import logging

from .config import get_settings
from .models import User

logger = logging.getLogger("saathi.auth")


def deliver_reset_code(user: User, code: str) -> None:
    if get_settings().is_production:
        logger.error("Password reset requested for user %s but no delivery provider is configured.", user.id)
        return
    logger.warning("[DEV ONLY] Password reset code for %s is %s", user.email, code)
