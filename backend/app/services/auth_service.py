"""Authentication business logic: multi-step registration, login, 2FA, JWT sessions, password reset."""

import uuid
from datetime import timedelta

from fastapi import status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.exceptions import RecussistException
from app.core.text_utils import truncate_utf8_bytes
from app.database.base import utc_now_naive
from app.models.user import OtpVerification, User, UserProfile, UserSession
from app.schemas.auth import (
    AuthTokensResponse,
    LoginPayload,
    LoginTwoFactorPayload,
    OtpChallengeResponse,
    PasswordResetConfirmPayload,
    PasswordResetRequestPayload,
    PasswordResetVerifyPayload,
    RegisterCompletePayload,
    RegisterRequestOtpPayload,
    UserOut,
    UserProfileOut,
    VerifyOtpPayload,
    VerifyRegistrationOtpResponse,
)
from app.security.hashing import hash_password, hash_token, verify_password
from app.security.jwt import (
    create_access_token,
    create_purpose_token,
    create_refresh_token,
    decode_token,
)
from app.services.activity_log_service import log_activity
from app.services.otp_service import (
    create_and_send_otp,
    mask_mobile,
    resend_otp_challenge,
    verify_otp_challenge,
)


def serialize_user(user: User) -> UserOut:
    """Convert Oracle ORM User + UserProfile to safe API response schema."""
    profile_out = None
    if user.profile:
        avatar_url = (
            f"/api/v1/users/avatar/{user.id}" if user.profile.avatar_path else None
        )
        profile_out = UserProfileOut(
            date_of_birth=user.profile.date_of_birth,
            occupation=user.profile.occupation,
            profession=user.profile.profession,
            specialization=user.profile.specialization,
            target_role=user.profile.target_role,
            bio=user.profile.bio,
            linkedin_url=user.profile.linkedin_url,
            github_url=user.profile.github_url,
            portfolio_url=user.profile.portfolio_url,
            location=user.profile.location,
            avatar_url=avatar_url,
            theme_preference=user.profile.theme_preference or "bright-white",
        )
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        mobile_number=user.mobile_number,
        role=user.role or "USER",
        is_mobile_verified=user.is_mobile_verified,
        two_factor_enabled=user.two_factor_enabled,
        must_change_password=bool(user.must_change_password),
        suspended_at=user.suspended_at,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
        profile=profile_out,
    )


def _issue_session_tokens(
    db: Session,
    *,
    user: User,
    ip_address: str | None,
    user_agent: str | None,
) -> AuthTokensResponse:
    settings = get_settings()
    now = utc_now_naive()
    jti = uuid.uuid4().hex
    access_token = create_access_token(user.id, jti, user.email)
    refresh_token = create_refresh_token(user.id, jti)

    session_row = UserSession(
        user_id=user.id,
        token_jti=jti,
        refresh_token_hash=hash_token(refresh_token),
        ip_address=truncate_utf8_bytes(ip_address, 64),
        user_agent=truncate_utf8_bytes(user_agent, 500),
        expires_at=now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(session_row)
    user.last_login_at = now
    db.commit()
    user_loaded = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.id == user.id)
        .first()
    )

    return AuthTokensResponse(
        requires_2fa=False,
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=serialize_user(user_loaded or user),
    )


def start_registration_otp(
    db: Session, payload: RegisterRequestOtpPayload
) -> OtpChallengeResponse:
    """Validate unique email/mobile and dispatch registration mobile OTP."""
    existing_email = db.query(User).filter(User.email == payload.email).first()
    if existing_email:
        raise RecussistException(
            "An account with this email address already exists.",
            status_code=status.HTTP_409_CONFLICT,
            error_code="DUPLICATE_EMAIL",
        )

    existing_mobile = (
        db.query(User).filter(User.mobile_number == payload.mobile_number).first()
    )
    if existing_mobile:
        raise RecussistException(
            "An account with this mobile number already exists.",
            status_code=status.HTTP_409_CONFLICT,
            error_code="DUPLICATE_MOBILE",
        )

    return create_and_send_otp(
        db,
        mobile_number=payload.mobile_number,
        purpose="REGISTRATION",
        email=payload.email,
    )


def verify_registration_otp(
    db: Session, payload: VerifyOtpPayload
) -> VerifyRegistrationOtpResponse:
    """Verify registration OTP and issue signed short-lived registration_token."""
    otp_row = verify_otp_challenge(
        db,
        challenge_token=payload.challenge_token,
        otp_code=payload.otp_code,
        expected_purpose="REGISTRATION",
    )
    reg_token = create_purpose_token(
        subject=otp_row.challenge_token,
        purpose="REGISTRATION_VERIFIED",
        extra={
            "mobile_number": otp_row.mobile_number,
            "email": otp_row.email,
        },
        expires_minutes=20,
    )
    return VerifyRegistrationOtpResponse(
        verified=True,
        registration_token=reg_token,
        masked_mobile=mask_mobile(otp_row.mobile_number),
    )


def resend_registration_otp(
    db: Session, challenge_token: str
) -> OtpChallengeResponse:
    return resend_otp_challenge(
        db,
        challenge_token=challenge_token,
        expected_purpose="REGISTRATION",
    )


def complete_registration(
    db: Session,
    payload: RegisterCompletePayload,
    ip_address: str | None,
    user_agent: str | None,
) -> AuthTokensResponse:
    """Verify registration token + OTP state, create User & UserProfile in Oracle, issue session."""
    decoded = decode_token(
        payload.registration_token,
        expected_type="purpose",
        expected_purpose="REGISTRATION_VERIFIED",
    )
    if not decoded:
        raise RecussistException(
            "Registration verification token is invalid or expired. Please verify your mobile number again.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_REGISTRATION_TOKEN",
        )

    challenge_token = decoded.get("sub")
    otp_row = (
        db.query(OtpVerification)
        .filter(
            OtpVerification.challenge_token == challenge_token,
            OtpVerification.purpose == "REGISTRATION",
            OtpVerification.is_used == True,
            OtpVerification.verified_at.isnot(None),
            OtpVerification.mobile_number == payload.mobile_number,
        )
        .first()
    )
    if not otp_row:
        raise RecussistException(
            "Mobile verification proof could not be confirmed for this mobile number.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="MOBILE_NOT_VERIFIED",
        )

    dup = (
        db.query(User)
        .filter(
            or_(
                User.email == payload.email,
                User.mobile_number == payload.mobile_number,
            )
        )
        .first()
    )
    if dup:
        raise RecussistException(
            "Email or mobile number is already registered.",
            status_code=status.HTTP_409_CONFLICT,
            error_code="DUPLICATE_ACCOUNT",
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        mobile_number=payload.mobile_number,
        password_hash=hash_password(payload.password),
        is_mobile_verified=True,
        is_active=True,
        two_factor_enabled=False,
    )
    db.add(user)
    db.flush()

    profile = UserProfile(
        user_id=user.id,
        date_of_birth=payload.date_of_birth,
        occupation=payload.occupation,
        profession=payload.profession,
        specialization=payload.specialization,
    )
    db.add(profile)
    log_activity(
        db,
        user_id=user.id,
        action_type="USER_REGISTERED",
        entity_type="USER",
        entity_id=user.id,
        ip_address=ip_address,
        metadata={"profession": payload.profession, "occupation": payload.occupation},
    )
    return _issue_session_tokens(
        db, user=user, ip_address=ip_address, user_agent=user_agent
    )


def _find_user_by_identifier(db: Session, identifier: str) -> User | None:
    cleaned = identifier.strip()
    if "@" in cleaned:
        return (
            db.query(User)
            .filter(User.email == cleaned.lower(), User.deleted_at.is_(None))
            .first()
        )
    digits = "".join(ch for ch in cleaned if ch.isdigit())
    candidates = [cleaned]
    if digits:
        candidates.append(f"+{digits}")
    return (
        db.query(User)
        .filter(User.mobile_number.in_(candidates), User.deleted_at.is_(None))
        .first()
    )


def login_user(
    db: Session,
    payload: LoginPayload,
    ip_address: str | None,
    user_agent: str | None,
) -> AuthTokensResponse:
    """Authenticate user with email/mobile + password, lockout protection, and optional 2FA."""
    settings = get_settings()
    now = utc_now_naive()
    user = _find_user_by_identifier(db, payload.identifier)

    if not user:
        raise RecussistException(
            "Invalid login credentials.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_CREDENTIALS",
        )

    if user.suspended_at is not None or not user.is_active:
        reason = f" Reason: {user.suspended_reason}" if user.suspended_reason else ""
        raise RecussistException(
            f"This account is suspended or deactivated.{reason}",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="ACCOUNT_SUSPENDED",
        )

    if user.locked_until and user.locked_until > now:
        remaining_min = max(1, int((user.locked_until - now).total_seconds() // 60) + 1)
        raise RecussistException(
            f"Account temporarily locked due to repeated failed attempts. Try again in {remaining_min} minute(s).",
            status_code=status.HTTP_423_LOCKED,
            error_code="ACCOUNT_LOCKED",
        )

    if not verify_password(payload.password, user.password_hash):
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= settings.MAX_FAILED_LOGIN_ATTEMPTS:
            user.locked_until = now + timedelta(minutes=settings.ACCOUNT_LOCKOUT_MINUTES)
            user.failed_login_attempts = 0
        log_activity(
            db,
            user_id=user.id,
            action_type="USER_LOGIN_FAILED",
            entity_type="USER",
            entity_id=user.id,
            status="FAILURE",
            ip_address=ip_address,
        )
        db.commit()
        raise RecussistException(
            "Invalid login credentials.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_CREDENTIALS",
        )

    user.failed_login_attempts = 0
    user.locked_until = None

    if user.two_factor_enabled:
        db.commit()
        challenge = create_and_send_otp(
            db,
            mobile_number=user.mobile_number,
            purpose="LOGIN_2FA",
            email=user.email,
            user_id=user.id,
        )
        return AuthTokensResponse(
            requires_2fa=True,
            two_factor_challenge=challenge,
        )

    log_activity(
        db,
        user_id=user.id,
        action_type="USER_LOGIN",
        entity_type="USER",
        entity_id=user.id,
        ip_address=ip_address,
    )
    return _issue_session_tokens(
        db, user=user, ip_address=ip_address, user_agent=user_agent
    )


def verify_login_two_factor(
    db: Session,
    payload: LoginTwoFactorPayload,
    ip_address: str | None,
    user_agent: str | None,
) -> AuthTokensResponse:
    otp_row = verify_otp_challenge(
        db,
        challenge_token=payload.challenge_token,
        otp_code=payload.otp_code,
        expected_purpose="LOGIN_2FA",
    )
    user = (
        db.query(User)
        .filter(
            User.id == otp_row.user_id,
            User.is_active == True,
            User.suspended_at.is_(None),
            User.deleted_at.is_(None),
        )
        .first()
    )
    if not user:
        raise RecussistException(
            "User account not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="USER_NOT_FOUND",
        )
    log_activity(
        db,
        user_id=user.id,
        action_type="USER_LOGIN_2FA",
        entity_type="USER",
        entity_id=user.id,
        ip_address=ip_address,
    )
    return _issue_session_tokens(
        db, user=user, ip_address=ip_address, user_agent=user_agent
    )


def refresh_access_session(
    db: Session,
    refresh_token: str,
    ip_address: str | None,
) -> AuthTokensResponse:
    """Validate refresh JWT and rotate session tokens securely."""
    payload = decode_token(refresh_token, expected_type="refresh")
    if not payload:
        raise RecussistException(
            "Invalid or expired refresh token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_REFRESH_TOKEN",
        )

    try:
        user_id = int(payload["sub"])
        jti = str(payload["jti"])
    except (KeyError, ValueError, TypeError) as exc:
        raise RecussistException(
            "Malformed refresh token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_REFRESH_TOKEN",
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
    if not session_row or session_row.refresh_token_hash != hash_token(refresh_token):
        raise RecussistException(
            "Session has been revoked or expired.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="SESSION_REVOKED",
        )

    user = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(
            User.id == user_id,
            User.is_active == True,
            User.suspended_at.is_(None),
            User.deleted_at.is_(None),
        )
        .first()
    )
    if not user:
        raise RecussistException(
            "User account is inactive.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="ACCOUNT_INACTIVE",
        )

    settings = get_settings()
    new_access = create_access_token(user.id, jti, user.email)
    new_refresh = create_refresh_token(user.id, jti)
    session_row.refresh_token_hash = hash_token(new_refresh)
    session_row.expires_at = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    if ip_address:
        session_row.ip_address = ip_address[:64]
    db.commit()

    return AuthTokensResponse(
        requires_2fa=False,
        access_token=new_access,
        refresh_token=new_refresh,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=serialize_user(user),
    )


def logout_session(
    db: Session, user: User, session_row: UserSession, ip_address: str | None
) -> None:
    session_row.revoked_at = utc_now_naive()
    log_activity(
        db,
        user_id=user.id,
        action_type="USER_LOGOUT",
        entity_type="SESSION",
        entity_id=session_row.id,
        ip_address=ip_address,
    )
    db.commit()


def logout_all_sessions(db: Session, user: User, ip_address: str | None) -> int:
    now = utc_now_naive()
    active_sessions = (
        db.query(UserSession)
        .filter(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
        .all()
    )
    for row in active_sessions:
        row.revoked_at = now
    log_activity(
        db,
        user_id=user.id,
        action_type="USER_LOGOUT_ALL",
        entity_type="USER",
        entity_id=user.id,
        ip_address=ip_address,
        metadata={"revoked_count": len(active_sessions)},
    )
    db.commit()
    return len(active_sessions)


def request_password_reset(
    db: Session, payload: PasswordResetRequestPayload
) -> OtpChallengeResponse:
    user = _find_user_by_identifier(db, payload.identifier)
    if not user or not user.is_mobile_verified:
        raise RecussistException(
            "No verified account matches this email or mobile number.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="ACCOUNT_NOT_FOUND",
        )
    return create_and_send_otp(
        db,
        mobile_number=user.mobile_number,
        purpose="PASSWORD_RESET",
        email=user.email,
        user_id=user.id,
    )


def verify_password_reset_otp(
    db: Session, payload: PasswordResetVerifyPayload
) -> str:
    otp_row = verify_otp_challenge(
        db,
        challenge_token=payload.challenge_token,
        otp_code=payload.otp_code,
        expected_purpose="PASSWORD_RESET",
    )
    return create_purpose_token(
        subject=str(otp_row.user_id),
        purpose="PASSWORD_RESET_VERIFIED",
        extra={"challenge_token": otp_row.challenge_token},
        expires_minutes=15,
    )


def confirm_password_reset(
    db: Session, payload: PasswordResetConfirmPayload, ip_address: str | None
) -> None:
    decoded = decode_token(
        payload.reset_token,
        expected_type="purpose",
        expected_purpose="PASSWORD_RESET_VERIFIED",
    )
    if not decoded:
        raise RecussistException(
            "Password reset token is invalid or expired.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_RESET_TOKEN",
        )

    user_id = int(decoded["sub"])
    challenge_token = decoded.get("challenge_token")
    otp_row = (
        db.query(OtpVerification)
        .filter(
            OtpVerification.challenge_token == challenge_token,
            OtpVerification.user_id == user_id,
            OtpVerification.purpose == "PASSWORD_RESET",
            OtpVerification.is_used == True,
            OtpVerification.verified_at.isnot(None),
        )
        .first()
    )
    if not otp_row:
        raise RecussistException(
            "Verified password reset proof not found.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="RESET_NOT_VERIFIED",
        )

    user = db.query(User).filter(User.id == user_id, User.deleted_at.is_(None)).first()
    if not user:
        raise RecussistException(
            "Account not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="USER_NOT_FOUND",
        )

    user.password_hash = hash_password(payload.new_password)
    user.failed_login_attempts = 0
    user.locked_until = None

    now = utc_now_naive()
    sessions = (
        db.query(UserSession)
        .filter(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
        .all()
    )
    for sess in sessions:
        sess.revoked_at = now

    log_activity(
        db,
        user_id=user.id,
        action_type="PASSWORD_RESET",
        entity_type="USER",
        entity_id=user.id,
        ip_address=ip_address,
    )
    db.commit()
