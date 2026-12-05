"""Account Security, Sessions, Export, and Deletion endpoints (/api/v1/settings/*)."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User, UserSession
from app.schemas.auth import ApiMessageResponse, UserOut
from app.schemas.resume import (
    ChangePasswordPayload,
    DeleteAccountPayload,
    SettingsOverviewOut,
    ToggleTwoFactorPayload,
)
from app.security.dependencies import get_current_session_and_user, get_current_user
from app.services import auth_service, user_service

router = APIRouter(prefix="/settings", tags=["Settings"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("", response_model=SettingsOverviewOut)
def get_settings(
    auth: tuple[User, UserSession] = Depends(get_current_session_and_user),
    db: Session = Depends(get_db),
) -> SettingsOverviewOut:
    user, session_row = auth
    return user_service.get_settings_overview(db, user=user, current_session=session_row)


@router.post("/change-password", response_model=ApiMessageResponse)
def change_password(
    request: Request,
    payload: ChangePasswordPayload,
    auth: tuple[User, UserSession] = Depends(get_current_session_and_user),
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    user, session_row = auth
    user_service.change_password(
        db,
        user=user,
        current_session=session_row,
        payload=payload,
        ip_address=_client_ip(request),
    )
    return ApiMessageResponse(
        message="Password updated successfully. Other active sessions were signed out."
    )


@router.post("/toggle-2fa", response_model=UserOut)
def toggle_two_factor(
    request: Request,
    payload: ToggleTwoFactorPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    updated = user_service.toggle_two_factor(
        db, user=current_user, enabled=payload.enabled, ip_address=_client_ip(request)
    )
    return auth_service.serialize_user(updated)


@router.delete("/sessions/{session_id}", response_model=ApiMessageResponse)
def revoke_session(
    request: Request,
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    user_service.revoke_specific_session(
        db, user=current_user, session_id=session_id, ip_address=_client_ip(request)
    )
    return ApiMessageResponse(message="Session revoked successfully.")


@router.get("/export")
def export_my_data(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Export all personal profile, resume structures, and ATS reports as JSON."""
    return user_service.export_user_account_data(
        db, user=current_user, ip_address=_client_ip(request)
    )


@router.post("/delete-account", response_model=ApiMessageResponse)
def delete_account(
    request: Request,
    payload: DeleteAccountPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    user_service.delete_user_account(
        db, user=current_user, payload=payload, ip_address=_client_ip(request)
    )
    return ApiMessageResponse(
        message="Your account and associated private documents have been permanently deleted."
    )
