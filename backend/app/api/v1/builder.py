"""Resume Builder, Template listing, and On-Demand PDF Export routes (/api/v1/builder/*)."""

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.core.text_utils import safe_content_disposition
from app.database.session import get_db
from app.models.user import User
from app.schemas.builder import (
    BuilderCreateResumePayload,
    BuilderUpdateResumePayload,
    ResumeTemplateOut,
)
from app.schemas.resume import ResumeDetailOut
from app.security.dependencies import get_current_user
from app.services import pdf_generator_service, resume_builder_service

router = APIRouter(prefix="/builder", tags=["Resume Builder & Templates"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("/templates", response_model=list[ResumeTemplateOut])
def get_templates(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ResumeTemplateOut]:
    """Return active professional A4 resume templates from Oracle RESUME_TEMPLATES."""
    return resume_builder_service.list_active_templates(db)


@router.post("/resumes", response_model=ResumeDetailOut, status_code=status.HTTP_201_CREATED)
def create_resume(
    request: Request,
    payload: BuilderCreateResumePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    """Create a brand new resume from builder sections and generate A4 PDF."""
    return resume_builder_service.create_resume_from_builder(
        db, user=current_user, payload=payload, ip_address=_client_ip(request)
    )


@router.put("/resumes/{resume_id}", response_model=ResumeDetailOut)
def update_resume(
    request: Request,
    resume_id: int,
    payload: BuilderUpdateResumePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    """Save modifications as a new version or an updated copy without overwriting original v1."""
    return resume_builder_service.update_resume_from_builder(
        db,
        user=current_user,
        resume_id=resume_id,
        payload=payload,
        ip_address=_client_ip(request),
    )


@router.post("/preview-pdf")
def render_preview_pdf(
    payload: BuilderCreateResumePayload,
    current_user: User = Depends(get_current_user),
) -> Response:
    """Render an on-demand A4 PDF stream directly from current builder state."""
    pdf_bytes = pdf_generator_service.generate_resume_pdf_bytes(
        payload.template_key, payload.sections
    )
    safe_name = (payload.title or "Recussist_Resume").replace(" ", "_")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": safe_content_disposition("inline", f"{safe_name}.pdf")},
    )
