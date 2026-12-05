"""Support, Feedback & Public Site Config API routes (/api/v1/support/*)."""

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import ApiMessageResponse
from app.schemas.support import (
    FeedbackCreatePayload,
    FeedbackMineOut,
    PublicReviewsSummaryOut,
    SiteConfigOut,
    SupportTicketCreatePayload,
    SupportTicketOut,
)
from app.security.dependencies import get_current_user
from app.services import support_service

router = APIRouter(prefix="/support", tags=["Help, Support & Ratings"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("/site-config", response_model=SiteConfigOut)
def get_site_config() -> SiteConfigOut:
    """Public centralized site & owner contact configuration."""
    return support_service.get_public_site_config()


@router.get("/public-reviews", response_model=PublicReviewsSummaryOut)
def get_public_reviews(db: Session = Depends(get_db)) -> PublicReviewsSummaryOut:
    """Public approved customer ratings & reviews (non-private display info only)."""
    return support_service.get_public_reviews_summary(db)


@router.post("/tickets", response_model=SupportTicketOut, status_code=status.HTTP_201_CREATED)
def submit_support_ticket(
    request: Request,
    payload: SupportTicketCreatePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SupportTicketOut:
    return support_service.create_support_ticket(
        db, user=current_user, payload=payload, ip_address=_client_ip(request)
    )


@router.get("/tickets", response_model=list[SupportTicketOut])
def get_my_tickets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SupportTicketOut]:
    return support_service.list_my_support_tickets(db, user=current_user)


@router.post("/reviews", response_model=FeedbackMineOut, status_code=status.HTTP_201_CREATED)
def submit_review(
    request: Request,
    payload: FeedbackCreatePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FeedbackMineOut:
    return support_service.submit_feedback_rating(
        db, user=current_user, payload=payload, ip_address=_client_ip(request)
    )


@router.get("/reviews/me", response_model=list[FeedbackMineOut])
def get_my_reviews(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[FeedbackMineOut]:
    return support_service.list_my_feedback(db, user=current_user)


@router.put("/reviews/{feedback_id}", response_model=FeedbackMineOut)
def update_my_review(
    request: Request,
    feedback_id: int,
    payload: FeedbackCreatePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FeedbackMineOut:
    return support_service.update_my_feedback(
        db,
        user=current_user,
        feedback_id=feedback_id,
        payload=payload,
        ip_address=_client_ip(request),
    )


@router.delete("/reviews/{feedback_id}", response_model=ApiMessageResponse)
def delete_my_review(
    request: Request,
    feedback_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    support_service.delete_my_feedback(
        db,
        user=current_user,
        feedback_id=feedback_id,
        ip_address=_client_ip(request),
    )
    return ApiMessageResponse(message="Feedback entry deleted.")
