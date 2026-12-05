"""Administrator Console API endpoints (/api/v1/admin/*) protected by strict backend RBAC."""

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.schemas.admin import (
    AdminCustomerMetadataOut,
    AdminEditUserMetadataPayload,
    AdminFeedbackApprovalPayload,
    AdminFeedbackItemOut,
    AdminOverviewStatsOut,
    AdminSuspendPayload,
    AdminTicketItemOut,
    AdminTicketUpdatePayload,
)
from app.schemas.auth import ApiMessageResponse
from app.security.dependencies import require_admin
from app.services import admin_service

router = APIRouter(prefix="/admin", tags=["Administrator Console"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("/overview", response_model=AdminOverviewStatsOut)
def admin_overview(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOverviewStatsOut:
    return admin_service.get_admin_overview(db)


@router.get("/users", response_model=list[AdminCustomerMetadataOut])
def admin_list_users(
    search: str | None = Query(default=None, max_length=120),
    status_filter: str | None = Query(default=None, pattern="^(active|suspended)$"),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[AdminCustomerMetadataOut]:
    return admin_service.list_customer_accounts(
        db, search=search, status_filter=status_filter
    )


@router.patch("/users/{user_id}", response_model=AdminCustomerMetadataOut)
def admin_edit_user(
    request: Request,
    user_id: int,
    payload: AdminEditUserMetadataPayload,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminCustomerMetadataOut:
    return admin_service.edit_customer_metadata(
        db,
        admin_user=admin_user,
        target_user_id=user_id,
        payload=payload,
        ip_address=_client_ip(request),
    )


@router.post("/users/{user_id}/suspend", response_model=AdminCustomerMetadataOut)
def admin_suspend_user(
    request: Request,
    user_id: int,
    payload: AdminSuspendPayload,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminCustomerMetadataOut:
    return admin_service.suspend_or_reactivate_user(
        db,
        admin_user=admin_user,
        target_user_id=user_id,
        suspend=True,
        reason=payload.reason,
        ip_address=_client_ip(request),
    )


@router.post("/users/{user_id}/reactivate", response_model=AdminCustomerMetadataOut)
def admin_reactivate_user(
    request: Request,
    user_id: int,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminCustomerMetadataOut:
    return admin_service.suspend_or_reactivate_user(
        db,
        admin_user=admin_user,
        target_user_id=user_id,
        suspend=False,
        ip_address=_client_ip(request),
    )


@router.delete("/users/{user_id}", response_model=ApiMessageResponse)
def admin_delete_user(
    request: Request,
    user_id: int,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    admin_service.delete_customer_account(
        db,
        admin_user=admin_user,
        target_user_id=user_id,
        ip_address=_client_ip(request),
    )
    return ApiMessageResponse(message="Customer account permanently removed.")


@router.get("/support-tickets", response_model=list[AdminTicketItemOut])
def admin_list_tickets(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[AdminTicketItemOut]:
    return admin_service.list_all_support_tickets(db)


@router.patch("/support-tickets/{ticket_id}", response_model=AdminTicketItemOut)
def admin_update_ticket(
    request: Request,
    ticket_id: int,
    payload: AdminTicketUpdatePayload,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminTicketItemOut:
    return admin_service.update_support_ticket(
        db,
        admin_user=admin_user,
        ticket_id=ticket_id,
        payload=payload,
        ip_address=_client_ip(request),
    )


@router.get("/reviews", response_model=list[AdminFeedbackItemOut])
def admin_list_reviews(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[AdminFeedbackItemOut]:
    return admin_service.list_all_feedback_ratings(db)


@router.patch("/reviews/{feedback_id}", response_model=AdminFeedbackItemOut)
def admin_moderate_review(
    request: Request,
    feedback_id: int,
    payload: AdminFeedbackApprovalPayload,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminFeedbackItemOut:
    return admin_service.set_feedback_approval(
        db,
        admin_user=admin_user,
        feedback_id=feedback_id,
        is_approved=payload.is_approved,
        ip_address=_client_ip(request),
    )
