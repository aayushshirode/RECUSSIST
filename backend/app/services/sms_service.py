"""Configurable SMS Gateway integration (Twilio, MSG91, and explicit Dev Testing Mode)."""

from dataclasses import dataclass

import httpx
from fastapi import status

from app.core.config import get_settings
from app.core.exceptions import RecussistException
from app.core.logging_config import get_logger

logger = get_logger(__name__)


@dataclass
class SmsDeliveryResult:
    delivered: bool
    delivery_mode: str  # "twilio", "msg91", or "development"
    notice: str
    dev_otp: str | None = None


def send_otp_sms(mobile_number: str, otp_code: str, purpose: str) -> SmsDeliveryResult:
    """Deliver OTP via configured SMS provider; never fake carrier delivery."""
    settings = get_settings()
    provider = settings.SMS_PROVIDER

    if provider == "dev":
        if settings.APP_ENV == "production" or not settings.DEV_OTP_MODE:
            raise RecussistException(
                "Development OTP mode is disabled outside development environments. Configure Twilio or MSG91.",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                error_code="SMS_PROVIDER_NOT_CONFIGURED",
            )
        logger.info("dev_otp_generated", purpose=purpose)
        return SmsDeliveryResult(
            delivered=True,
            delivery_mode="development",
            notice="Development OTP Testing Mode active — SMS was not sent over a carrier network.",
            dev_otp=otp_code,
        )

    if provider == "twilio":
        if not (settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN and settings.TWILIO_FROM_NUMBER):
            raise RecussistException(
                "Twilio SMS provider is selected but credentials are incomplete.",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                error_code="SMS_PROVIDER_MISCONFIGURED",
            )
        url = (
            f"https://api.twilio.com/2010-04-01/Accounts/"
            f"{settings.TWILIO_ACCOUNT_SID}/Messages.json"
        )
        body_text = (
            f"Your RECUSSIST verification code is {otp_code}. "
            f"Valid for {settings.OTP_EXPIRY_MINUTES} minutes. Do not share this code."
        )
        try:
            with httpx.Client(timeout=15.0) as client:
                resp = client.post(
                    url,
                    data={
                        "To": mobile_number,
                        "From": settings.TWILIO_FROM_NUMBER,
                        "Body": body_text,
                    },
                    auth=(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN),
                )
            if resp.status_code not in (200, 201):
                logger.error("twilio_sms_failed", status_code=resp.status_code)
                raise RecussistException(
                    "Unable to deliver verification SMS via Twilio at this time.",
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    error_code="SMS_DELIVERY_FAILED",
                )
        except httpx.HTTPError as exc:
            logger.error("twilio_http_error", error=str(exc))
            raise RecussistException(
                "SMS gateway connection failed. Please try again shortly.",
                status_code=status.HTTP_502_BAD_GATEWAY,
                error_code="SMS_GATEWAY_UNREACHABLE",
            ) from exc

        return SmsDeliveryResult(
            delivered=True,
            delivery_mode="twilio",
            notice="Verification code sent via SMS.",
            dev_otp=None,
        )

    if provider == "msg91":
        if not (settings.MSG91_AUTH_KEY and settings.MSG91_TEMPLATE_ID):
            raise RecussistException(
                "MSG91 SMS provider is selected but credentials are incomplete.",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                error_code="SMS_PROVIDER_MISCONFIGURED",
            )
        digits_mobile = mobile_number.lstrip("+")
        try:
            with httpx.Client(timeout=15.0) as client:
                resp = client.post(
                    "https://control.msg91.com/api/v5/otp",
                    headers={
                        "authkey": settings.MSG91_AUTH_KEY,
                        "content-type": "application/json",
                    },
                    json={
                        "template_id": settings.MSG91_TEMPLATE_ID,
                        "mobile": digits_mobile,
                        "otp": otp_code,
                        "sender": settings.MSG91_SENDER_ID,
                        "otp_expiry": settings.OTP_EXPIRY_MINUTES,
                    },
                )
            if resp.status_code not in (200, 201):
                logger.error("msg91_sms_failed", status_code=resp.status_code)
                raise RecussistException(
                    "Unable to deliver verification SMS via MSG91 at this time.",
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    error_code="SMS_DELIVERY_FAILED",
                )
        except httpx.HTTPError as exc:
            logger.error("msg91_http_error", error=str(exc))
            raise RecussistException(
                "MSG91 SMS gateway connection failed. Please try again shortly.",
                status_code=status.HTTP_502_BAD_GATEWAY,
                error_code="SMS_GATEWAY_UNREACHABLE",
            ) from exc

        return SmsDeliveryResult(
            delivered=True,
            delivery_mode="msg91",
            notice="Verification code sent via SMS.",
            dev_otp=None,
        )

    raise RecussistException(
        "No SMS provider is configured. Set SMS_PROVIDER to 'twilio', 'msg91', or 'dev' (development only).",
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        error_code="SMS_PROVIDER_NOT_CONFIGURED",
    )
