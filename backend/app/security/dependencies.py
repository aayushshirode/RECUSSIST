"""FastAPI authentication and role-based access control dependencies."""

from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session, joinedload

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
        .options(joinedload(User.profile))
        .filter(User.id == user_id, User.deleted_at.is_(None))
        .first()
    )
    if not user:
        raise RecussistException(
            "User account no longer exists.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="ACCOUNT_INACTIVE",
        )
    if user.suspended_at is not None or not user.is_active:
        reason = f" Reason: {user.suspended_reason}" if user.suspended_reason else ""
        raise RecussistException(
            f"This account has been suspended or deactivated.{reason}",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="ACCOUNT_SUSPENDED",
        )

    return user, session_row


def get_current_user(
    auth: tuple[User, UserSession] = Depends(get_current_session_and_user),
) -> User:
    """Return authenticated User model."""
    return auth[0]


def require_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    """Enforce backend Role-Based Access Control for Administrator endpoints."""
    if current_user.role != "ADMIN":
        raise RecussistException(
            "Administrator privileges are required to access this resource.",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="ADMIN_REQUIRED",
        )
    if current_user.must_change_password:
        raise RecussistException(
            "You must change your initial administrator password before accessing admin tools.",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="PASSWORD_CHANGE_REQUIRED",
        )
    return current_user
