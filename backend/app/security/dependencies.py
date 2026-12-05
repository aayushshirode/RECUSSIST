"""FastAPI authentication dependencies verifying JWT access tokens and active Oracle sessions."""

from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.exceptions import RecussistException
from app.database.base import utc_now_naive
from app.database.session import get_db
from app.models.user import User, UserSession
from app.security.jwt import decode_token

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_session_and_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> tuple[User, UserSession]:
    """Authenticate bearer JWT and verify matching non-revoked Oracle session."""
    if not credentials or not credentials.credentials:
        raise RecussistException(
            "Authentication credentials were not provided.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="UNAUTHORIZED",
        )

    payload = decode_token(credentials.credentials, expected_type="access")
    if not payload:
        raise RecussistException(
            "Invalid or expired access token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_TOKEN",
        )

    try:
        user_id = int(payload["sub"])
        jti = str(payload["jti"])
    except (KeyError, ValueError, TypeError) as exc:
        raise RecussistException(
            "Malformed authentication token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_TOKEN",
        ) from exc

    now = utc_now_naive()
    session_row = (
        db.query(UserSession)
        .filter(
            UserSession.user_id == user_id,
            UserSession.token_jti == jti,
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > now,
        )
        .first()
    )
    if not session_row:
        raise RecussistException(
            "Session has been logged out or expired. Please sign in again.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="SESSION_REVOKED",
        )

    user = (
        db.query(User)
        .filter(User.id == user_id, User.is_active == True, User.deleted_at.is_(None))
        .first()
    )
    if not user:
        raise RecussistException(
            "User account is inactive or no longer exists.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="ACCOUNT_INACTIVE",
        )

    return user, session_row


def get_current_user(
    auth: tuple[User, UserSession] = Depends(get_current_session_and_user),
) -> User:
    """Return authenticated User model."""
    return auth[0]
