"""User profile, avatar upload, security settings, data export, and account deletion services."""

import json
import shutil
import uuid
from datetime import datetime
from pathlib import Path

from fastapi import status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import RecussistException
from app.database.base import utc_now_naive
from app.models.ats import AtsAnalysis, JobDescription
from app.models.audit import UserActivityLog
from app.models.resume import Resume
from app.models.user import OtpVerification, User, UserSession
from app.schemas.resume import (
    ActiveSessionOut,
    ChangePasswordPayload,
    DeleteAccountPayload,
    ProfileUpdatePayload,
    SettingsOverviewOut,
)
from app.security.file_validation import resolve_safe_storage_path, validate_avatar_upload
from app.security.hashing import hash_password, verify_password
from app.services.activity_log_service import log_activity
from app.services.auth_service import serialize_user


def update_user_profile(
    db: Session,
    *,
    user: User,
    payload: ProfileUpdatePayload,
    ip_address: str | None,
) -> User:
    user.full_name = " ".join(payload.full_name.strip().split())
    profile = user.profile
    if not profile:
        raise RecussistException(
            "User profile record missing.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="PROFILE_NOT_FOUND",
        )

    profile.date_of_birth = payload.date_of_birth
    profile.occupation = payload.occupation
    profile.profession = payload.profession
    profile.specialization = " ".join(payload.specialization.strip().split())
    profile.target_role = payload.target_role
    profile.bio = payload.bio
    profile.linkedin_url = payload.linkedin_url
    profile.github_url = payload.github_url
    profile.portfolio_url = payload.portfolio_url
    profile.location = payload.location

    log_activity(
        db,
        user_id=user.id,
        action_type="PROFILE_UPDATED",
        entity_type="USER_PROFILE",
        entity_id=profile.id,
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(user)
    return user


def save_user_avatar(
    db: Session,
    *,
    user: User,
    filename: str,
    raw_bytes: bytes,
    ip_address: str | None,
) -> User:
    ext, clean_bytes = validate_avatar_upload(filename, raw_bytes)
    user_dir = resolve_safe_storage_path(str(user.id), subdir="avatars")
    user_dir.mkdir(parents=True, exist_ok=True)

    # Remove old avatar safely if present
    if user.profile and user.profile.avatar_path:
        old_path = resolve_safe_storage_path(user.profile.avatar_path)
        if old_path.exists():
            old_path.unlink(missing_ok=True)

    stored_name = f"avatar_{uuid.uuid4().hex}{ext}"
    target_path = resolve_safe_storage_path(f"{user.id}/{stored_name}", subdir="avatars")
    target_path.write_bytes(clean_bytes)

    user.profile.avatar_path = f"avatars/{user.id}/{stored_name}"
    log_activity(
        db,
        user_id=user.id,
        action_type="AVATAR_UPDATED",
        entity_type="USER_PROFILE",
        entity_id=user.profile.id,
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(user)
    return user


def get_avatar_file_path(user: User) -> Path:
    if not user.profile or not user.profile.avatar_path:
        raise RecussistException(
            "No profile avatar uploaded.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="AVATAR_NOT_FOUND",
        )
    target = resolve_safe_storage_path(user.profile.avatar_path)
    if not target.exists():
        raise RecussistException(
            "Avatar file could not be located on storage.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="AVATAR_MISSING",
        )
    return target


def get_settings_overview(
    db: Session, *, user: User, current_session: UserSession
) -> SettingsOverviewOut:
    settings = get_settings()
    now = utc_now_naive()
    sessions = (
        db.query(UserSession)
        .filter(
            UserSession.user_id == user.id,
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > now,
        )
        .order_by(UserSession.created_at.desc())
        .all()
    )
    session_list = [
        ActiveSessionOut(
            id=s.id,
            ip_address=s.ip_address,
            user_agent=s.user_agent,
            created_at=s.created_at,
            expires_at=s.expires_at,
            is_current=(s.id == current_session.id),
        )
        for s in sessions
    ]
    return SettingsOverviewOut(
        user=serialize_user(user),
        active_sessions=session_list,
        ai_configured=settings.ai_is_configured,
        ai_model=settings.OPENROUTER_MODEL,
        sms_provider=settings.SMS_PROVIDER,
    )


def change_password(
    db: Session,
    *,
    user: User,
    current_session: UserSession,
    payload: ChangePasswordPayload,
    ip_address: str | None,
) -> None:
    if not verify_password(payload.current_password, user.password_hash):
        raise RecussistException(
            "Current password is incorrect.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INCORRECT_CURRENT_PASSWORD",
        )
    if payload.current_password == payload.new_password:
        raise RecussistException(
            "New password must differ from current password.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="SAME_PASSWORD",
        )

    user.password_hash = hash_password(payload.new_password)
    user.must_change_password = False
    now = utc_now_naive()
    other_sessions = (
        db.query(UserSession)
        .filter(
            UserSession.user_id == user.id,
            UserSession.id != current_session.id,
            UserSession.revoked_at.is_(None),
        )
        .all()
    )
    for sess in other_sessions:
        sess.revoked_at = now

    log_activity(
        db,
        user_id=user.id,
        action_type="PASSWORD_CHANGED",
        entity_type="USER",
        entity_id=user.id,
        ip_address=ip_address,
    )
    db.commit()


VALID_THEMES = {"midnight-black", "navy-blue", "emerald-green", "bright-white"}


def update_theme_preference(
    db: Session, *, user: User, theme: str, ip_address: str | None
) -> User:
    if theme not in VALID_THEMES:
        raise RecussistException(
            f"Unsupported theme '{theme}'.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INVALID_THEME",
        )
    if not user.profile:
        raise RecussistException(
            "User profile record missing.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="PROFILE_NOT_FOUND",
        )
    user.profile.theme_preference = theme
    log_activity(
        db,
        user_id=user.id,
        action_type="THEME_UPDATED",
        entity_type="USER_PROFILE",
        entity_id=user.profile.id,
        ip_address=ip_address,
        metadata={"theme": theme},
    )
    db.commit()
    db.refresh(user)
    return user


def toggle_two_factor(
    db: Session,
    *,
    user: User,
    enabled: bool,
    ip_address: str | None,
) -> User:
    if enabled and not user.is_mobile_verified:
        raise RecussistException(
            "Verify your mobile number before enabling Two-Factor Authentication.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="MOBILE_NOT_VERIFIED",
        )
    user.two_factor_enabled = enabled
    log_activity(
        db,
        user_id=user.id,
        action_type="TWO_FACTOR_UPDATED",
        entity_type="USER",
        entity_id=user.id,
        ip_address=ip_address,
        metadata={"enabled": enabled},
    )
    db.commit()
    db.refresh(user)
    return user


def revoke_specific_session(
    db: Session, *, user: User, session_id: int, ip_address: str | None
) -> None:
    target = (
        db.query(UserSession)
        .filter(UserSession.id == session_id, UserSession.user_id == user.id)
        .first()
    )
    if not target:
        raise RecussistException(
            "Session not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="SESSION_NOT_FOUND",
        )
    target.revoked_at = utc_now_naive()
    log_activity(
        db,
        user_id=user.id,
        action_type="SESSION_REVOKED",
        entity_type="SESSION",
        entity_id=target.id,
        ip_address=ip_address,
    )
    db.commit()


def export_user_account_data(db: Session, *, user: User, ip_address: str | None) -> dict:
    """Export user profile, resumes, versions, sections, and ATS analyses as portable JSON."""
    resumes = (
        db.query(Resume)
        .filter(Resume.owner_user_id == user.id)
        .order_by(Resume.created_at.desc())
        .all()
    )
    analyses = (
        db.query(AtsAnalysis)
        .filter(AtsAnalysis.user_id == user.id)
        .order_by(AtsAnalysis.created_at.desc())
        .all()
    )
    jds = (
        db.query(JobDescription)
        .filter(JobDescription.user_id == user.id)
        .order_by(JobDescription.created_at.desc())
        .all()
    )

    export_payload = {
        "exported_at_utc": datetime.utcnow().isoformat(),
        "application": "RECUSSIST",
        "account": serialize_user(user).model_dump(mode="json"),
        "resumes": [
            {
                "id": r.id,
                "title": r.title,
                "category": r.category,
                "original_filename": r.original_filename,
                "file_type": r.file_type,
                "current_version_no": r.current_version_no,
                "latest_ats_score": float(r.latest_ats_score) if r.latest_ats_score is not None else None,
                "status": r.status,
                "created_at": r.created_at.isoformat(),
                "versions": [
                    {
                        "version_no": v.version_no,
                        "change_summary": v.change_summary,
                        "created_at": v.created_at.isoformat(),
                        "sections": [
                            {
                                "section_type": s.section_type,
                                "section_title": s.section_title,
                                "structured_data": json.loads(s.structured_data_json or "{}"),
                            }
                            for s in v.sections
                        ],
                    }
                    for v in r.versions
                ],
            }
            for r in resumes
        ],
        "job_descriptions": [
            {
                "id": jd.id,
                "job_title": jd.job_title,
                "company_name": jd.company_name,
                "description_text": jd.description_text,
                "created_at": jd.created_at.isoformat(),
            }
            for jd in jds
        ],
        "ats_analyses": [
            {
                "id": a.id,
                "resume_id": a.resume_id,
                "overall_score": float(a.overall_score),
                "job_match_percentage": float(a.job_match_percentage) if a.job_match_percentage is not None else None,
                "ai_status": a.ai_status,
                "ai_summary": a.ai_summary,
                "created_at": a.created_at.isoformat(),
            }
            for a in analyses
        ],
    }

    log_activity(
        db,
        user_id=user.id,
        action_type="ACCOUNT_DATA_EXPORTED",
        entity_type="USER",
        entity_id=user.id,
        ip_address=ip_address,
    )
    db.commit()
    return export_payload


def delete_user_account(
    db: Session,
    *,
    user: User,
    payload: DeleteAccountPayload,
    ip_address: str | None,
) -> None:
    """Confirm password & explicit confirmation phrase, remove stored files, and deactivate/purge."""
    if payload.confirmation_text.strip() != "DELETE MY ACCOUNT":
        raise RecussistException(
            "Type 'DELETE MY ACCOUNT' exactly to confirm permanent account deletion.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="CONFIRMATION_MISMATCH",
        )
    if not verify_password(payload.password, user.password_hash):
        raise RecussistException(
            "Password verification failed.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_PASSWORD",
        )

    settings = get_settings()
    user_id = user.id

    # Record anonymized audit log before deleting user row (ON DELETE SET NULL keeps audit trace)
    log_activity(
        db,
        user_id=user_id,
        action_type="ACCOUNT_DELETED",
        entity_type="USER",
        entity_id=user_id,
        ip_address=ip_address,
    )
    db.flush()

    # Remove stored physical documents for this user
    for sub in ("resumes", "exports", "avatars"):
        user_dir = Path(settings.storage_path) / sub / str(user_id)
        if user_dir.exists():
            shutil.rmtree(user_dir, ignore_errors=True)

    db.query(OtpVerification).filter(OtpVerification.user_id == user_id).delete()
    db.delete(user)
    db.commit()
