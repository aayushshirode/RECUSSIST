"""Dashboard analytics and recent activity endpoint (/api/v1/dashboard/*)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.database.session import get_db
from app.models.ats import AtsAnalysis
from app.models.audit import UserActivityLog
from app.models.resume import Resume
from app.models.user import User
from app.schemas.resume import (
    ActivityLogOut,
    DashboardAnalysisPreview,
    DashboardOverviewOut,
)
from app.security.dependencies import get_current_user
from app.services.resume_upload_service import serialize_resume_summary

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/overview", response_model=DashboardOverviewOut)
def get_dashboard_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardOverviewOut:
    """Return live dashboard counts, recent resumes, ATS reports, score trend, and activity."""
    active_resumes = (
        db.query(Resume)
        .options(joinedload(Resume.template))
        .filter(Resume.owner_user_id == current_user.id, Resume.is_deleted == False)
        .order_by(Resume.updated_at.desc())
        .all()
    )

    analyses = (
        db.query(AtsAnalysis)
        .options(joinedload(AtsAnalysis.job_description))
        .filter(AtsAnalysis.user_id == current_user.id)
        .order_by(AtsAnalysis.created_at.desc())
        .all()
    )

    resume_title_map = {r.id: r.title for r in active_resumes}
    if len(analyses) > 0:
        missing_ids = {a.resume_id for a in analyses if a.resume_id not in resume_title_map}
        if missing_ids:
            extra_resumes = db.query(Resume).filter(Resume.id.in_(missing_ids)).all()
            for r in extra_resumes:
                resume_title_map[r.id] = r.title

    latest_score = float(analyses[0].overall_score) if analyses else None
    avg_score = (
        round(sum(float(a.overall_score) for a in analyses) / len(analyses), 1)
        if analyses
        else None
    )

    recent_analyses = [
        DashboardAnalysisPreview(
            id=a.id,
            resume_id=a.resume_id,
            resume_title=resume_title_map.get(a.resume_id, "Resume"),
            overall_score=float(a.overall_score),
            job_match_percentage=float(a.job_match_percentage)
            if a.job_match_percentage is not None
            else None,
            job_title=a.job_description.job_title if a.job_description else None,
            ai_status=a.ai_status,
            created_at=a.created_at,
        )
        for a in analyses[:5]
    ]

    score_trend = [
        {
            "label": a.created_at.strftime("%b %d"),
            "score": float(a.overall_score),
            "resume_title": resume_title_map.get(a.resume_id, "Resume"),
        }
        for a in reversed(analyses[:8])
    ]

    logs = (
        db.query(UserActivityLog)
        .filter(UserActivityLog.user_id == current_user.id)
        .order_by(UserActivityLog.created_at.desc())
        .limit(8)
        .all()
    )

    return DashboardOverviewOut(
        total_saved_resumes=len(active_resumes),
        total_ats_analyses=len(analyses),
        latest_ats_score=latest_score,
        average_ats_score=avg_score,
        recent_resumes=[serialize_resume_summary(r) for r in active_resumes[:5]],
        recent_analyses=recent_analyses,
        score_trend=score_trend,
        recent_activity=[
            ActivityLogOut(
                id=log.id,
                action_type=log.action_type,
                entity_type=log.entity_type,
                entity_id=log.entity_id,
                status=log.status,
                created_at=log.created_at,
            )
            for log in logs
        ],
    )
