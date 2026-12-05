"""Admin Management Services — strictly non-private account metadata, aggregate stats & support."""

import shutil
from pathlib import Path

from fastapi import status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.exceptions import RecussistException
from app.core.text_utils import truncate_utf8_bytes
from app.database.base import utc_now_naive
from app.models.ats import AtsAnalysis
from app.models.resume import Resume
from app.models.support import FeedbackRating, SupportTicket
from app.models.user import OtpVerification, User, UserSession
from app.schemas.admin import (
    AdminCustomerMetadataOut,
    AdminEditUserMetadataPayload,
    AdminFeedbackItemOut,
    AdminOverviewStatsOut,
    AdminTicketItemOut,
    AdminTicketUpdatePayload,
)
from app.services.activity_log_service import log_activity


def get_admin_overview(db: Session) -> AdminOverviewStatsOut:
    """Return aggregate non-private platform counts across Oracle tables."""
    users = db.query(User).filter(User.deleted_at.is_(None)).all()
    total_users = len(users)
    suspended_users = sum(1 for u in users if u.suspended_at is not None or not u.is_active)
    active_users = total_users - suspended_users
    verified_users = sum(1 for u in users if u.is_mobile_verified)

    total_resumes = db.query(func.count(Resume.id)).filter(Resume.is_deleted == False).scalar() or 0
    total_analyses = db.query(func.count(AtsAnalysis.id)).scalar() or 0
    total_tickets = db.query(func.count(SupportTicket.id)).scalar() or 0
    open_tickets = (
        db.query(func.count(SupportTicket.id))
        .filter(SupportTicket.status.in_(["OPEN", "IN_REVIEW"]))
        .scalar()
        or 0
    )

    ratings = db.query(FeedbackRating.rating).all()
    total_reviews = len(ratings)
    avg_rating = round(sum(r[0] for r in ratings) / total_reviews, 2) if total_reviews else 0.0

    return AdminOverviewStatsOut(
        total_users=total_users,
        active_users=active_users,
        suspended_users=suspended_users,
        verified_users=verified_users,
        total_resumes_count=int(total_resumes),
        total_analyses_count=int(total_analyses),
        total_support_tickets=int(total_tickets),
        open_support_tickets=int(open_tickets),
        total_reviews=total_reviews,
        average_rating=avg_rating,
    )


def list_customer_accounts(
    db: Session,
    *,
    search: str | None = None,
    status_filter: str | None = None,
) -> list[AdminCustomerMetadataOut]:
    """Return minimum account metadata ONLY (never passwords, secrets, or resume contents)."""
    users = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.deleted_at.is_(None))
        .order_by(User.created_at.desc())
        .all()
    )

    # Aggregate counts per user without fetching any resume text or private titles
    resume_counts = dict(
        db.query(Resume.owner_user_id, func.count(Resume.id))
        .filter(Resume.is_deleted == False)
        .group_by(Resume.owner_user_id)
        .all()
    )
    analysis_counts = dict(
        db.query(AtsAnalysis.user_id, func.count(AtsAnalysis.id))
        .group_by(AtsAnalysis.user_id)
        .all()
    )

    q = search.strip().lower() if search and search.strip() else None
    result: list[AdminCustomerMetadataOut] = []

    for u in users:
        is_suspended = u.suspended_at is not None or not u.is_active
        if status_filter == "active" and is_suspended:
            continue
        if status_filter == "suspended" and not is_suspended:
            continue
        if q and q not in u.full_name.lower() and q not in u.email.lower() and q not in u.mobile_number:
            continue

        result.append(
            AdminCustomerMetadataOut(
                id=u.id,
                full_name=u.full_name,
                email=u.email,
                mobile_number=u.mobile_number,
                role=u.role,
                is_active=u.is_active,
                is_mobile_verified=u.is_mobile_verified,
                two_factor_enabled=u.two_factor_enabled,
                must_change_password=u.must_change_password,
                suspended_at=u.suspended_at,
                suspended_reason=u.suspended_reason,
                occupation=u.profile.occupation if u.profile else None,
                profession=u.profile.profession if u.profile else None,
                specialization=u.profile.specialization if u.profile else None,
                resume_count=int(resume_counts.get(u.id, 0)),
                analysis_count=int(analysis_counts.get(u.id, 0)),
                last_login_at=u.last_login_at,
                created_at=u.created_at,
            )
        )
    return result


def edit_customer_metadata(
    db: Session,
    *,
    admin_user: User,
    target_user_id: int,
    payload: AdminEditUserMetadataPayload,
    ip_address: str | None = None,
) -> AdminCustomerMetadataOut:
    target = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.id == target_user_id, User.deleted_at.is_(None))
        .first()
    )
    if not target:
        raise RecussistException(
            "User account not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="USER_NOT_FOUND",
        )

    target.full_name = truncate_utf8_bytes(" ".join(payload.full_name.strip().split()), 150) or target.full_name
    if target.profile:
        target.profile.occupation = payload.occupation
        target.profile.profession = payload.profession
        target.profile.specialization = truncate_utf8_bytes(
            " ".join(payload.specialization.strip().split()), 150
        ) or target.profile.specialization

    log_activity(
        db,
        user_id=admin_user.id,
        action_type="ADMIN_USER_METADATA_EDITED",
        entity_type="USER",
        entity_id=target.id,
        ip_address=ip_address,
    )
    db.commit()
    return next(
        item
        for item in list_customer_accounts(db)
        if item.id == target.id
    )


def suspend_or_reactivate_user(
    db: Session,
    *,
    admin_user: User,
    target_user_id: int,
    suspend: bool,
    reason: str | None = None,
    ip_address: str | None = None,
) -> AdminCustomerMetadataOut:
    target = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.id == target_user_id, User.deleted_at.is_(None))
        .first()
    )
    if not target:
        raise RecussistException(
            "User account not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="USER_NOT_FOUND",
        )
    if target.id == admin_user.id or target.role == "ADMIN":
        raise RecussistException(
            "Administrator accounts cannot be suspended via this action.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="CANNOT_SUSPEND_ADMIN",
        )

    now = utc_now_naive()
    if suspend:
        target.is_active = False
        target.suspended_at = now
        target.suspended_reason = truncate_utf8_bytes((reason or "Suspended by administrator").strip(), 500)
        sessions = (
            db.query(UserSession)
            .filter(UserSession.user_id == target.id, UserSession.revoked_at.is_(None))
            .all()
        )
        for sess in sessions:
            sess.revoked_at = now
    else:
        target.is_active = True
        target.suspended_at = None
        target.suspended_reason = None
        target.failed_login_attempts = 0
        target.locked_until = None

    log_activity(
        db,
        user_id=admin_user.id,
        action_type="ADMIN_USER_SUSPENDED" if suspend else "ADMIN_USER_REACTIVATED",
        entity_type="USER",
        entity_id=target.id,
        ip_address=ip_address,
    )
    db.commit()
    return next(item for item in list_customer_accounts(db) if item.id == target.id)


def delete_customer_account(
    db: Session,
    *,
    admin_user: User,
    target_user_id: int,
    ip_address: str | None = None,
) -> None:
    target = db.query(User).filter(User.id == target_user_id, User.deleted_at.is_(None)).first()
    if not target:
        raise RecussistException(
            "User account not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="USER_NOT_FOUND",
        )
    if target.id == admin_user.id or target.role == "ADMIN":
        raise RecussistException(
            "Administrator accounts cannot be deleted.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="CANNOT_DELETE_ADMIN",
        )

    settings = get_settings()
    for sub in ("resumes", "exports", "avatars"):
        user_dir = Path(settings.storage_path) / sub / str(target.id)
        if user_dir.exists():
            shutil.rmtree(user_dir, ignore_errors=True)

    log_activity(
        db,
        user_id=admin_user.id,
        action_type="ADMIN_USER_DELETED",
        entity_type="USER",
        entity_id=target.id,
        ip_address=ip_address,
    )
    db.query(OtpVerification).filter(OtpVerification.user_id == target.id).delete()
    db.delete(target)
    db.commit()


def list_all_support_tickets(db: Session) -> list[AdminTicketItemOut]:
    rows = (
        db.query(SupportTicket)
        .options(joinedload(SupportTicket.user))
        .order_by(SupportTicket.created_at.desc())
        .all()
    )
    return [
        AdminTicketItemOut(
            id=r.id,
            user_id=r.user_id,
            user_name=r.user.full_name if r.user else "Deleted User",
            user_email=r.user.email if r.user else "N/A",
            subject=r.subject,
            message=r.message,
            status=r.status,
            admin_notes=r.admin_notes,
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r in rows
    ]


def update_support_ticket(
    db: Session,
    *,
    admin_user: User,
    ticket_id: int,
    payload: AdminTicketUpdatePayload,
    ip_address: str | None = None,
) -> AdminTicketItemOut:
    row = (
        db.query(SupportTicket)
        .options(joinedload(SupportTicket.user))
        .filter(SupportTicket.id == ticket_id)
        .first()
    )
    if not row:
        raise RecussistException(
            "Support ticket not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="TICKET_NOT_FOUND",
        )
    row.status = payload.status
    row.admin_notes = truncate_utf8_bytes(payload.admin_notes.strip(), 1000) if payload.admin_notes else None
    log_activity(
        db,
        user_id=admin_user.id,
        action_type="ADMIN_TICKET_UPDATED",
        entity_type="SUPPORT_TICKET",
        entity_id=row.id,
        ip_address=ip_address,
        metadata={"status": payload.status},
    )
    db.commit()
    db.refresh(row)
    return AdminTicketItemOut(
        id=row.id,
        user_id=row.user_id,
        user_name=row.user.full_name if row.user else "Deleted User",
        user_email=row.user.email if row.user else "N/A",
        subject=row.subject,
        message=row.message,
        status=row.status,
        admin_notes=row.admin_notes,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def list_all_feedback_ratings(db: Session) -> list[AdminFeedbackItemOut]:
    rows = (
        db.query(FeedbackRating)
        .options(joinedload(FeedbackRating.user).joinedload(User.profile))
        .order_by(FeedbackRating.created_at.desc())
        .all()
    )
    return [
        AdminFeedbackItemOut(
            id=r.id,
            user_id=r.user_id,
            user_name=r.user.full_name if r.user else "Deleted User",
            user_email=r.user.email if r.user else "N/A",
            profession=r.user.profile.profession if r.user and r.user.profile else None,
            rating=r.rating,
            review_text=r.review_text,
            is_approved=r.is_approved,
            created_at=r.created_at,
        )
        for r in rows
    ]


def set_feedback_approval(
    db: Session,
    *,
    admin_user: User,
    feedback_id: int,
    is_approved: bool,
    ip_address: str | None = None,
) -> AdminFeedbackItemOut:
    row = (
        db.query(FeedbackRating)
        .options(joinedload(FeedbackRating.user).joinedload(User.profile))
        .filter(FeedbackRating.id == feedback_id)
        .first()
    )
    if not row:
        raise RecussistException(
            "Feedback entry not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="FEEDBACK_NOT_FOUND",
        )
    row.is_approved = is_approved
    log_activity(
        db,
        user_id=admin_user.id,
        action_type="ADMIN_FEEDBACK_MODERATED",
        entity_type="FEEDBACK_RATING",
        entity_id=row.id,
        ip_address=ip_address,
        metadata={"is_approved": is_approved},
    )
    db.commit()
    db.refresh(row)
    return AdminFeedbackItemOut(
        id=row.id,
        user_id=row.user_id,
        user_name=row.user.full_name if row.user else "Deleted User",
        user_email=row.user.email if row.user else "N/A",
        profession=row.user.profile.profession if row.user and row.user.profile else None,
        rating=row.rating,
        review_text=row.review_text,
        is_approved=row.is_approved,
        created_at=row.created_at,
    )
