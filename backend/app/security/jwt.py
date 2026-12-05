"""JWT access, refresh, and short-lived workflow token issuance and verification."""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt

from app.core.config import get_settings


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def create_access_token(user_id: int, session_jti: str, email: str) -> str:
    """Issue a signed JWT access token bound to a session JTI."""
    settings = get_settings()
    now = _now_utc()
    payload = {
        "sub": str(user_id),
        "jti": session_jti,
        "email": email,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)).timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(user_id: int, session_jti: str) -> str:
    """Issue a signed JWT refresh token bound to a persistent USER_SESSIONS row."""
    settings = get_settings()
    now = _now_utc()
    payload = {
        "sub": str(user_id),
        "jti": session_jti,
        "nonce": uuid.uuid4().hex,
        "type": "refresh",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)).timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_purpose_token(
    subject: str,
    purpose: str,
    extra: dict[str, Any] | None = None,
    expires_minutes: int = 15,
) -> str:
    """Issue a signed short-lived token for verified registration, 2FA, or password reset."""
    settings = get_settings()
    now = _now_utc()
    payload: dict[str, Any] = {
        "sub": subject,
        "jti": uuid.uuid4().hex,
        "type": "purpose",
        "purpose": purpose,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=expires_minutes)).timestamp()),
    }
    if extra:
        payload.update(extra)
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_token(token: str, expected_type: str, expected_purpose: str | None = None) -> dict[str, Any] | None:
    """Decode and validate JWT signature, expiration, token type, and optional purpose."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except JWTError:
        return None

    if payload.get("type") != expected_type:
        return None
    if expected_purpose is not None and payload.get("purpose") != expected_purpose:
        return None
    return payload
