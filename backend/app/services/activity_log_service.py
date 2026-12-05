"""Audit activity logging service (strictly sanitized, never storing secrets/PII)."""

import json
from typing import Any

from sqlalchemy.orm import Session

from app.models.audit import UserActivityLog

FORBIDDEN_LOG_KEYS = {
    "password",
    "otp",
    "token",
    "access_token",
    "refresh_token",
    "raw_text",
    "secret",
}


def log_activity(
    db: Session,
    *,
    action_type: str,
    user_id: int | None = None,
    entity_type: str | None = None,
    entity_id: int | None = None,
    status: str = "SUCCESS",
    ip_address: str | None = None,
    metadata: dict[str, Any] | None = None,
    commit: bool = False,
) -> UserActivityLog:
    """Persist a sanitized audit event into USER_ACTIVITY_LOGS."""
    safe_meta: dict[str, Any] = {}
    if metadata:
        for k, v in metadata.items():
            if k.lower() not in FORBIDDEN_LOG_KEYS:
                safe_meta[k] = v

    entry = UserActivityLog(
        user_id=user_id,
        action_type=action_type[:64],
        entity_type=entity_type[:64] if entity_type else None,
        entity_id=entity_id,
        status=status,
        ip_address=ip_address[:64] if ip_address else None,
        metadata_json=json.dumps(safe_meta) if safe_meta else None,
    )
    db.add(entry)
    if commit:
        db.commit()
    return entry
