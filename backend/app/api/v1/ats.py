"""ATS Analysis & Job Description Matcher REST endpoints (/api/v1/ats/*)."""

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import RecussistException
from app.database.session import get_db
from app.models.ats import AtsAnalysis
from app.models.resume import Resume, ResumeVersion
from app.models.user import User
from app.schemas.ats import AtsAnalysisOut, RunAtsAnalysisPayload
from app.schemas.auth import ApiMessageResponse
from app.security.dependencies import get_current_user
from app.services import ats_engine_service
from app.services.activity_log_service import log_activity

router = APIRouter(prefix="/ats", tags=["ATS Engine & Job Matcher"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.post("/analyze", response_model=AtsAnalysisOut, status_code=status.HTTP_201_CREATED)
def analyze_resume(
    request: Request,
    payload: RunAtsAnalysisPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AtsAnalysisOut:
    """Run deterministic 100-pt ATS evaluation, optional JD matching, and optional AI feedback."""
    return ats_engine_service.run_ats_analysis(
        db, user=current_user, payload=payload, ip_address=_client_ip(request)
    )


@router.get("/reports", response_model=list[AtsAnalysisOut])
def list_analysis_reports(
    resume_id: int | None = Query(default=None, ge=1),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AtsAnalysisOut]:
    """List saved ATS analysis reports owned by the authenticated user."""
    query = (
        db.query(AtsAnalysis)
        .options(
            joinedload(AtsAnalysis.categories),
            joinedload(AtsAnalysis.job_description),
        )
        .filter(AtsAnalysis.user_id == current_user.id)
    )
    if resume_id is not None:
        query = query.filter(AtsAnalysis.resume_id == resume_id)
    rows = query.order_by(AtsAnalysis.created_at.desc()).all()

    if not rows:
        return []

    resume_ids = {r.resume_id for r in rows}
    version_ids = {r.resume_version_id for r in rows}
    resumes = {r.id: r.title for r in db.query(Resume).filter(Resume.id.in_(resume_ids)).all()}
    versions = {v.id: v.version_no for v in db.query(ResumeVersion).filter(ResumeVersion.id.in_(version_ids)).all()}

    return [
        ats_engine_service.serialize_ats_analysis(
            row,
            resume_title=resumes.get(row.resume_id, "Resume"),
            version_no=versions.get(row.resume_version_id, 1),
        )
        for row in rows
    ]


@router.get("/reports/{analysis_id}", response_model=AtsAnalysisOut)
def get_analysis_report(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AtsAnalysisOut:
    """Retrieve a specific owned ATS analysis report."""
    row = (
        db.query(AtsAnalysis)
        .options(
            joinedload(AtsAnalysis.categories),
            joinedload(AtsAnalysis.job_description),
        )
        .filter(AtsAnalysis.id == analysis_id, AtsAnalysis.user_id == current_user.id)
        .first()
    )
    if not row:
        raise RecussistException(
            "ATS analysis report not found or access denied.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="REPORT_NOT_FOUND",
        )
    resume = db.query(Resume).filter(Resume.id == row.resume_id).first()
    version = db.query(ResumeVersion).filter(ResumeVersion.id == row.resume_version_id).first()
    return ats_engine_service.serialize_ats_analysis(
        row,
        resume_title=resume.title if resume else "Resume",
        version_no=version.version_no if version else 1,
    )


@router.delete("/reports/{analysis_id}", response_model=ApiMessageResponse)
def delete_analysis_report(
    request: Request,
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    row = (
        db.query(AtsAnalysis)
        .options(
            joinedload(AtsAnalysis.categories),
            joinedload(AtsAnalysis.job_description),
        )
        .filter(AtsAnalysis.id == analysis_id, AtsAnalysis.user_id == current_user.id)
        .first()
    )
    if not row:
        raise RecussistException(
            "ATS analysis report not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="REPORT_NOT_FOUND",
        )
    db.delete(row)
    log_activity(
        db,
        user_id=current_user.id,
        action_type="ATS_REPORT_DELETED",
        entity_type="ATS_ANALYSIS",
        entity_id=analysis_id,
        ip_address=_client_ip(request),
    )
    db.commit()
    return ApiMessageResponse(message="Analysis report deleted.")
