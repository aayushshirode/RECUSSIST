"""Support Tickets, Persistent Star Ratings, and Public Review Services."""

from fastapi import status
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.exceptions import RecussistException
from app.core.text_utils import truncate_utf8_bytes
from app.models.support import FeedbackRating, SupportTicket
from app.models.user import User
from app.schemas.support import (
    FeedbackCreatePayload,
    FeedbackMineOut,
    PublicReviewItem,
    PublicReviewsSummaryOut,
    SiteConfigOut,
    SupportTicketCreatePayload,
    SupportTicketOut,
)
from app.services.activity_log_service import log_activity


def get_public_site_config() -> SiteConfigOut:
    """Return centralized owner/support contact details from environment config."""
    settings = get_settings()
    return SiteConfigOut(
        owner_name=settings.SUPPORT_OWNER_NAME.strip() or None,
        contact_email=settings.SUPPORT_CONTACT_EMAIL.strip() or None,
        contact_phone=settings.SUPPORT_CONTACT_PHONE.strip() or None,
    )


def create_support_ticket(
    db: Session,
    *,
    user: User,
    payload: SupportTicketCreatePayload,
    ip_address: str | None = None,
) -> SupportTicketOut:
    ticket = SupportTicket(
        user_id=user.id,
        subject=truncate_utf8_bytes(payload.subject, 200) or "Support Request",
        message=payload.message,
        status="OPEN",
    )
    db.add(ticket)
    db.flush()
    log_activity(
        db,
        user_id=user.id,
        action_type="SUPPORT_TICKET_CREATED",
        entity_type="SUPPORT_TICKET",
        entity_id=ticket.id,
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(ticket)
    return SupportTicketOut(
        id=ticket.id,
        subject=ticket.subject,
        message=ticket.message,
        status=ticket.status,
        admin_notes=ticket.admin_notes,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
    )


def list_my_support_tickets(db: Session, *, user: User) -> list[SupportTicketOut]:
    rows = (
        db.query(SupportTicket)
        .filter(SupportTicket.user_id == user.id)
        .order_by(SupportTicket.created_at.desc())
        .all()
    )
    return [
        SupportTicketOut(
            id=r.id,
            subject=r.subject,
            message=r.message,
            status=r.status,
            admin_notes=r.admin_notes,
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r in rows
    ]


def submit_feedback_rating(
    db: Session,
    *,
    user: User,
    payload: FeedbackCreatePayload,
    ip_address: str | None = None,
) -> FeedbackMineOut:
    fb = FeedbackRating(
        user_id=user.id,
        rating=payload.rating,
        review_text=payload.review_text,
        is_approved=True,
    )
    db.add(fb)
    db.flush()
    log_activity(
        db,
        user_id=user.id,
        action_type="FEEDBACK_SUBMITTED",
        entity_type="FEEDBACK_RATING",
        entity_id=fb.id,
        ip_address=ip_address,
        metadata={"rating": payload.rating},
    )
    db.commit()
    db.refresh(fb)
    return FeedbackMineOut(
        id=fb.id,
        rating=fb.rating,
        review_text=fb.review_text,
        is_approved=fb.is_approved,
        created_at=fb.created_at,
        updated_at=fb.updated_at,
    )


def list_my_feedback(db: Session, *, user: User) -> list[FeedbackMineOut]:
    rows = (
        db.query(FeedbackRating)
        .filter(FeedbackRating.user_id == user.id)
        .order_by(FeedbackRating.created_at.desc())
        .all()
    )
    return [
        FeedbackMineOut(
            id=r.id,
            rating=r.rating,
            review_text=r.review_text,
            is_approved=r.is_approved,
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r in rows
    ]


def update_my_feedback(
    db: Session,
    *,
    user: User,
    feedback_id: int,
    payload: FeedbackCreatePayload,
    ip_address: str | None = None,
) -> FeedbackMineOut:
    row = db.query(FeedbackRating).filter(FeedbackRating.id == feedback_id).first()
    if not row:
        raise RecussistException(
            "Feedback entry not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="FEEDBACK_NOT_FOUND",
        )
    if row.user_id != user.id:
        raise RecussistException(
            "You are not authorized to modify another user's feedback.",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="FORBIDDEN",
        )
    row.rating = payload.rating
    row.review_text = payload.review_text
    log_activity(
        db,
        user_id=user.id,
        action_type="FEEDBACK_UPDATED",
        entity_type="FEEDBACK_RATING",
        entity_id=row.id,
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(row)
    return FeedbackMineOut(
        id=row.id,
        rating=row.rating,
        review_text=row.review_text,
        is_approved=row.is_approved,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def delete_my_feedback(
    db: Session,
    *,
    user: User,
    feedback_id: int,
    ip_address: str | None = None,
) -> None:
    row = db.query(FeedbackRating).filter(FeedbackRating.id == feedback_id).first()
    if not row:
        raise RecussistException(
            "Feedback entry not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="FEEDBACK_NOT_FOUND",
        )
    if row.user_id != user.id:
        raise RecussistException(
            "You are not authorized to delete another user's feedback.",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="FORBIDDEN",
        )
    log_activity(
        db,
        user_id=user.id,
        action_type="FEEDBACK_DELETED",
        entity_type="FEEDBACK_RATING",
        entity_id=row.id,
        ip_address=ip_address,
    )
    db.delete(row)
    db.commit()


def _format_public_name(full_name: str) -> str:
    parts = [p for p in (full_name or "").strip().split() if p]
    if not parts:
        return "Recussist User"
    if len(parts) == 1:
        return parts[0]
    return f"{parts[0]} {parts[-1][0].upper()}."


def get_public_reviews_summary(db: Session) -> PublicReviewsSummaryOut:
    """Return approved ratings and non-private public reviews without exposing email/phone/IDs."""
    rows = (
        db.query(FeedbackRating)
        .options(joinedload(FeedbackRating.user).joinedload(User.profile))
        .filter(FeedbackRating.is_approved == True)
        .order_by(FeedbackRating.created_at.desc())
        .all()
    )
    valid_rows = [r for r in rows if r.user and r.user.deleted_at is None]
    total = len(valid_rows)
    avg = round(sum(r.rating for r in valid_rows) / total, 2) if total > 0 else 0.0

    reviews = [
        PublicReviewItem(
            id=r.id,
            reviewer_name=_format_public_name(r.user.full_name),
            profession=r.user.profile.profession if r.user and r.user.profile else None,
            rating=r.rating,
            review_text=r.review_text,
            created_at=r.created_at,
        )
        for r in valid_rows[:25]
    ]
    return PublicReviewsSummaryOut(
        average_rating=avg,
        total_reviews=total,
        reviews=reviews,
    )
