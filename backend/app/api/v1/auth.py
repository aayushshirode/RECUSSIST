"""Versioned Authentication & OTP API routes (/api/v1/auth/*)."""

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User, UserSession
from app.schemas.auth import (
    ApiMessageResponse,
    AuthTokensResponse,
    ForceChangePasswordPayload,
    LoginPayload,
    LoginTwoFactorPayload,
    OCCUPATION_OPTIONS,
    OtpChallengeResponse,
    PROFESSION_OPTIONS,
    PasswordResetConfirmPayload,
    PasswordResetRequestPayload,
    PasswordResetVerifyPayload,
    RefreshTokenPayload,
    RegisterCompletePayload,
    RegisterRequestOtpPayload,
    ResendOtpPayload,
    SPECIALIZATIONS_BY_PROFESSION,
    UserOut,
    VerifyOtpPayload,
    VerifyRegistrationOtpResponse,
)
from app.security.dependencies import get_current_session_and_user, get_current_user
from app.security.rate_limit import limiter
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("/registration-options")
def get_registration_options() -> dict:
    """Return Occupation, Profession, and dynamic Specialization mappings."""
    return {
        "occupations": list(OCCUPATION_OPTIONS),
        "professions": list(PROFESSION_OPTIONS),
        "specializations_by_profession": SPECIALIZATIONS_BY_PROFESSION,
    }


@router.post("/register/request-otp", response_model=OtpChallengeResponse)
@limiter.limit("10/minute")
def register_request_otp(
    request: Request,
    payload: RegisterRequestOtpPayload,
    db: Session = Depends(get_db),
) -> OtpChallengeResponse:
    """Step 1 & 2: Validate personal details, check duplicates, and send mobile OTP."""
    return auth_service.start_registration_otp(db, payload)


@router.post("/register/resend-otp", response_model=OtpChallengeResponse)
@limiter.limit("10/minute")
def register_resend_otp(
    request: Request,
    payload: ResendOtpPayload,
    db: Session = Depends(get_db),
) -> OtpChallengeResponse:
    """Resend registration OTP respecting cooldown and resend limits."""
    return auth_service.resend_registration_otp(db, payload.challenge_token)


@router.post("/register/verify-otp", response_model=VerifyRegistrationOtpResponse)
@limiter.limit("15/minute")
def register_verify_otp(
    request: Request,
    payload: VerifyOtpPayload,
    db: Session = Depends(get_db),
) -> VerifyRegistrationOtpResponse:
    """Step 2: Verify 6-digit OTP and issue short-lived registration verification token."""
    return auth_service.verify_registration_otp(db, payload)


@router.post(
    "/register/complete",
    response_model=AuthTokensResponse,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/minute")
def register_complete(
    request: Request,
    payload: RegisterCompletePayload,
    db: Session = Depends(get_db),
) -> AuthTokensResponse:
    """Step 3: Create verified user account with Argon2id password and open session."""
    return auth_service.complete_registration(
        db,
        payload,
        ip_address=_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post("/login", response_model=AuthTokensResponse)
@limiter.limit("15/minute")
def login(
    request: Request,
    payload: LoginPayload,
    db: Session = Depends(get_db),
) -> AuthTokensResponse:
    """Authenticate via email or mobile number and password (with optional 2FA challenge)."""
    return auth_service.login_user(
        db,
        payload,
        ip_address=_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post("/login/verify-2fa", response_model=AuthTokensResponse)
@limiter.limit("15/minute")
def login_verify_2fa(
    request: Request,
    payload: LoginTwoFactorPayload,
    db: Session = Depends(get_db),
) -> AuthTokensResponse:
    """Complete two-factor login using mobile OTP challenge."""
    return auth_service.verify_login_two_factor(
        db,
        payload,
        ip_address=_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post("/refresh", response_model=AuthTokensResponse)
@limiter.limit("30/minute")
def refresh_token(
    request: Request,
    payload: RefreshTokenPayload,
    db: Session = Depends(get_db),
) -> AuthTokensResponse:
    """Rotate refresh token and issue a fresh JWT access token."""
    return auth_service.refresh_access_session(
        db, payload.refresh_token, ip_address=_client_ip(request)
    )


@router.post("/logout", response_model=ApiMessageResponse)
def logout(
    request: Request,
    auth: tuple[User, UserSession] = Depends(get_current_session_and_user),
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    """Invalidate current user session."""
    user, session_row = auth
    auth_service.logout_session(db, user, session_row, ip_address=_client_ip(request))
    return ApiMessageResponse(message="Logged out successfully.")


@router.post("/logout-all", response_model=ApiMessageResponse)
def logout_all(
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    """Invalidate all active sessions across devices."""
    revoked = auth_service.logout_all_sessions(db, user, ip_address=_client_ip(request))
    return ApiMessageResponse(
        message="All active sessions have been revoked.",
        data={"revoked_sessions": revoked},
    )


@router.post("/password-reset/request", response_model=OtpChallengeResponse)
@limiter.limit("6/minute")
def password_reset_request(
    request: Request,
    payload: PasswordResetRequestPayload,
    db: Session = Depends(get_db),
) -> OtpChallengeResponse:
    """Send password reset OTP to the account's verified mobile number."""
    return auth_service.request_password_reset(db, payload)


@router.post("/password-reset/verify")
@limiter.limit("10/minute")
def password_reset_verify(
    request: Request,
    payload: PasswordResetVerifyPayload,
    db: Session = Depends(get_db),
) -> dict:
    """Verify password reset OTP and return short-lived reset_token."""
    reset_token = auth_service.verify_password_reset_otp(db, payload)
    return {"verified": True, "reset_token": reset_token}


@router.post("/password-reset/confirm", response_model=ApiMessageResponse)
@limiter.limit("10/minute")
def password_reset_confirm(
    request: Request,
    payload: PasswordResetConfirmPayload,
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    """Update account password and revoke existing sessions."""
    auth_service.confirm_password_reset(db, payload, ip_address=_client_ip(request))
    return ApiMessageResponse(
        message="Password updated successfully. You may now sign in with your new password."
    )


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    """Return authenticated user and profile metadata."""
    return auth_service.serialize_user(current_user)


@router.post("/change-initial-password", response_model=UserOut)
def change_initial_password(
    request: Request,
    payload: ForceChangePasswordPayload,
    auth: tuple[User, UserSession] = Depends(get_current_session_and_user),
    db: Session = Depends(get_db),
) -> UserOut:
    """Mandatory password change after initial admin provisioning login."""
    from app.services import user_service
    from app.schemas.resume import ChangePasswordPayload

    user, session_row = auth
    user_service.change_password(
        db,
        user=user,
        current_session=session_row,
        payload=ChangePasswordPayload(
            current_password=payload.current_password,
            new_password=payload.new_password,
            confirm_password=payload.confirm_password,
        ),
        ip_address=_client_ip(request),
    )
    db.refresh(user)
    return auth_service.serialize_user(user)
