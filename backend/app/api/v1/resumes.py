"""Resume upload, structured extraction retrieval, and extracted section review endpoints."""

from fastapi import APIRouter, Depends, File, Form, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.exceptions import RecussistException
from app.core.text_utils import safe_content_disposition
from app.database.session import get_db
from app.models.resume import ResumeVersion
from app.models.user import User
from app.schemas.resume import ResumeDetailOut, UpdateExtractedSectionsPayload
from app.security.dependencies import get_current_user
from app.security.file_validation import resolve_safe_storage_path
from app.services import resume_upload_service

router = APIRouter(prefix="/resumes", tags=["Resumes & Extraction"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.post("/upload", response_model=ResumeDetailOut, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    request: Request,
    file: UploadFile = File(...),
    title: str | None = Form(default=None),
    allow_duplicate: bool = Form(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    """Upload PDF/DOCX resume, validate signature, extract sections, and store in Oracle."""
    raw_bytes = await file.read()
    return resume_upload_service.handle_resume_upload(
        db,
        user=current_user,
        filename=file.filename or "resume.pdf",
        content_type=file.content_type,
        raw_bytes=raw_bytes,
        title=title,
        allow_duplicate=allow_duplicate,
        ip_address=_client_ip(request),
    )


@router.get("/{resume_id}", response_model=ResumeDetailOut)
def get_resume_detail(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    """Fetch resume details, extracted structured sections, and version history for owner."""
    resume = resume_upload_service.get_owned_resume_or_404(db, resume_id, current_user.id)
    return resume_upload_service.serialize_resume_detail(db, resume)


@router.put("/{resume_id}/extracted-sections", response_model=ResumeDetailOut)
def update_extracted_sections(
    request: Request,
    resume_id: int,
    payload: UpdateExtractedSectionsPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    """Save reviewed/corrected extracted resume details as a new immutable version."""
    return resume_upload_service.update_extracted_sections_as_new_version(
        db,
        user=current_user,
        resume_id=resume_id,
        payload=payload,
        ip_address=_client_ip(request),
    )


@router.get("/{resume_id}/download")
def download_resume_file(
    resume_id: int,
    version_no: int | None = Query(default=None, ge=1),
    inline: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    """Securely download or preview owned resume document from persistent storage."""
    resume = resume_upload_service.get_owned_resume_or_404(db, resume_id, current_user.id)
    target_version_no = version_no or resume.current_version_no
    version = (
        db.query(ResumeVersion)
        .filter(
            ResumeVersion.resume_id == resume.id,
            ResumeVersion.version_no == target_version_no,
        )
        .first()
    )
    if not version:
        raise RecussistException(
            "Requested resume version was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="VERSION_NOT_FOUND",
        )

    file_path = resolve_safe_storage_path(version.storage_path)
    if not file_path.exists():
        raise RecussistException(
            "Stored resume file could not be located on disk.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="STORED_FILE_MISSING",
        )

    media_type = (
        "application/pdf"
        if version.file_type == "PDF"
        else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    ext = "pdf" if version.file_type == "PDF" else "docx"
    safe_dl_name = f"{resume.title}_v{version.version_no}.{ext}".replace(" ", "_")
    disposition = "inline" if inline else "attachment"

    return FileResponse(
        path=str(file_path),
        media_type=media_type,
        headers={"Content-Disposition": safe_content_disposition(disposition, safe_dl_name)},
    )
