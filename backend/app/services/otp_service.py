"""OTP generation, hashing, cooldown enforcement, attempt limits, and reuse prevention."""

import uuid
from datetime import timedelta

from fastapi import status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import RecussistException
from app.database.base import utc_now_naive
from app.models.user import OtpVerification
from app.schemas.auth import OtpChallengeResponse
from app.security.hashing import generate_secure_otp, hash_otp, verify_otp_hash
from app.services.sms_service import send_otp_sms


def mask_mobile(mobile_number: str) -> str:
    """Return masked phone string for UI display (e.g., +91******4321)."""
    if len(mobile_number) <= 6:
        return "******"
    return f"{mobile_number[:3]}{'*' * (len(mobile_number) - 7)}{mobile_number[-4:]}"


def create_and_send_otp(
    db: Session,
    *,
    mobile_number: str,
    purpose: str,
    email: str | None = None,
    user_id: int | None = None,
) -> OtpChallengeResponse:
    """Create hashed OTP record in Oracle DB and dispatch via SMS gateway."""
    settings = get_settings()
    now = utc_now_naive()

    # Invalidate earlier unused challenges for the same mobile + purpose
    previous_active = (
        db.query(OtpVerification)
        .filter(
            OtpVerification.mobile_number == mobile_number,
            OtpVerification.purpose == purpose,
            OtpVerification.is_used == False,
        )
        .all()
    )
    for row in previous_active:
        row.is_used = True

    challenge_token = uuid.uuid4().hex
    otp_code = generate_secure_otp(6)
    otp_digest = hash_otp(otp_code, challenge_token)
    expires_at = now + timedelta(minutes=settings.OTP_EXPIRY_MINUTES)

    otp_row = OtpVerification(
        user_id=user_id,
        challenge_token=challenge_token,
        mobile_number=mobile_number,
        email=email,
        purpose=purpose,
        otp_hash=otp_digest,
        attempts=0,
        max_attempts=settings.OTP_MAX_ATTEMPTS,
        is_used=False,
        expires_at=expires_at,
        last_sent_at=now,
        resend_count=0,
    )
    db.add(otp_row)
    db.flush()

    delivery = send_otp_sms(mobile_number=mobile_number, otp_code=otp_code, purpose=purpose)
    db.commit()

    return OtpChallengeResponse(
        challenge_token=challenge_token,
        masked_mobile=mask_mobile(mobile_number),
        expires_in_seconds=settings.OTP_EXPIRY_MINUTES * 60,
        resend_cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
        delivery_mode=delivery.delivery_mode,
        notice=delivery.notice,
        dev_otp=delivery.dev_otp,
    )


def resend_otp_challenge(
    db: Session,
    *,
    challenge_token: str,
    expected_purpose: str,
) -> OtpChallengeResponse:
    """Resend OTP for an active challenge enforcing cooldown and maximum resend count."""
    settings = get_settings()
    now = utc_now_naive()

    otp_row = (
        db.query(OtpVerification)
        .filter(
            OtpVerification.challenge_token == challenge_token,
            OtpVerification.purpose == expected_purpose,
        )
        .first()
    )
    if not otp_row:
        raise RecussistException(
            "Verification session not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="OTP_CHALLENGE_NOT_FOUND",
        )
    if otp_row.is_used:
        raise RecussistException(
            "This verification challenge has already been completed or superseded.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="OTP_ALREADY_USED",
        )
    if otp_row.resend_count >= 5:
        raise RecussistException(
            "Maximum OTP resend attempts reached. Please restart the verification step.",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            error_code="OTP_RESEND_LIMIT",
        )

    elapsed = (now - otp_row.last_sent_at).total_seconds()
    if elapsed < settings.OTP_RESEND_COOLDOWN_SECONDS:
        remaining = int(settings.OTP_RESEND_COOLDOWN_SECONDS - elapsed)
        raise RecussistException(
            f"Please wait {remaining} seconds before requesting another OTP.",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            error_code="OTP_COOLDOWN_ACTIVE",
            details={"retry_after_seconds": remaining},
        )

    otp_code = generate_secure_otp(6)
    otp_row.otp_hash = hash_otp(otp_code, otp_row.challenge_token)
    otp_row.attempts = 0
    otp_row.resend_count += 1
    otp_row.last_sent_at = now
    otp_row.expires_at = now + timedelta(minutes=settings.OTP_EXPIRY_MINUTES)
    db.flush()

    delivery = send_otp_sms(
        mobile_number=otp_row.mobile_number,
        otp_code=otp_code,
        purpose=expected_purpose,
    )
    db.commit()

    return OtpChallengeResponse(
        challenge_token=otp_row.challenge_token,
        masked_mobile=mask_mobile(otp_row.mobile_number),
        expires_in_seconds=settings.OTP_EXPIRY_MINUTES * 60,
        resend_cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
        delivery_mode=delivery.delivery_mode,
        notice=delivery.notice,
        dev_otp=delivery.dev_otp,
    )


def verify_otp_challenge(
    db: Session,
    *,
    challenge_token: str,
    otp_code: str,
    expected_purpose: str,
) -> OtpVerification:
    """Verify OTP against stored hash with expiry, max attempts, and single-use guarantees."""
    now = utc_now_naive()
    otp_row = (
        db.query(OtpVerification)
        .filter(
            OtpVerification.challenge_token == challenge_token,
            OtpVerification.purpose == expected_purpose,
        )
        .first()
    )
    if not otp_row:
        raise RecussistException(
            "Invalid verification session.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="OTP_CHALLENGE_NOT_FOUND",
        )
    if otp_row.is_used:
        raise RecussistException(
            "This OTP has already been used or invalidated. Please request a new code.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="OTP_ALREADY_USED",
        )
    if now > otp_row.expires_at:
        otp_row.is_used = True
        db.commit()
        raise RecussistException(
            "OTP has expired. Please request a new verification code.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="OTP_EXPIRED",
        )
    if otp_row.attempts >= otp_row.max_attempts:
        otp_row.is_used = True
        db.commit()
        raise RecussistException(
            "Maximum verification attempts exceeded. Please request a new OTP.",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            error_code="OTP_ATTEMPTS_EXCEEDED",
        )

    otp_row.attempts += 1
    if not verify_otp_hash(otp_code, otp_row.challenge_token, otp_row.otp_hash):
        remaining = max(0, otp_row.max_attempts - otp_row.attempts)
        if remaining == 0:
            otp_row.is_used = True
        db.commit()
        raise RecussistException(
            f"Incorrect OTP code. {remaining} attempt(s) remaining.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INVALID_OTP",
            details={"attempts_remaining": remaining},
        )

    otp_row.is_used = True
    otp_row.verified_at = now
    db.commit()
    db.refresh(otp_row)
    return otp_row
