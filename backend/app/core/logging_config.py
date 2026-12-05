"""Structured logging configured to scrub secrets, OTPs, passwords, and resume PII."""

import logging
import sys
from typing import Any

import structlog

SENSITIVE_KEYS = {
    "password",
    "password_hash",
    "confirm_password",
    "current_password",
    "new_password",
    "otp",
    "otp_code",
    "otp_hash",
    "token",
    "access_token",
    "refresh_token",
    "authorization",
    "api_key",
    "secret",
    "jwt_secret_key",
    "otp_hmac_secret",
    "oracle_password",
    "raw_text",
    "raw_extracted_text",
    "resume_text",
}


def redact_sensitive_fields(_: Any, __: str, event_dict: dict[str, Any]) -> dict[str, Any]:
    """Ensure sensitive secrets, OTPs, tokens, and resume contents are never logged."""
    for key in list(event_dict.keys()):
        if key.lower() in SENSITIVE_KEYS:
            event_dict[key] = "[REDACTED]"
    return event_dict


def configure_logging() -> None:
    """Initialize structlog and stdlib logging once."""
    logging.basicConfig(
        format="%(message)s",
        stream=sys.stdout,
        level=logging.INFO,
    )
    structlog.configure(
        processors=[
            structlog.stdlib.add_log_level,
            structlog.processors.TimeStamper(fmt="iso"),
            redact_sensitive_fields,
            structlog.processors.JSONRenderer(),
        ],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )


def get_logger(name: str) -> structlog.stdlib.BoundLogger:
    return structlog.get_logger(name)
