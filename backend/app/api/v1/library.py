"""Central Resume Library, Version Management, Archive & Recycle Bin API routes (/api/v1/library/*)."""

from datetime import date

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import ApiMessageResponse
from app.schemas.builder import (
    LibraryListResponse,
    RenameResumePayload,
    RestoreVersionPayload,
    VersionComparisonOut,
)
from app.schemas.resume import ResumeDetailOut, ResumeVersionOut
from app.security.dependencies import get_current_user
from app.services import document_library_service

router = APIRouter(prefix="/library", tags=["Resume Library & Versioning"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("/resumes", response_model=LibraryListResponse)
def list_resumes(
    search: str | None = Query(default=None, max_length=150),
    category: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    include_deleted: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LibraryListResponse:
    return document_library_service.list_library_resumes(
        db,
        user=current_user,
        search=search,
        category=category,
        date_from=date_from,
        date_to=date_to,
        include_deleted=include_deleted,
    )


@router.patch("/resumes/{resume_id}/rename", response_model=ResumeDetailOut)
def rename_resume(
    request: Request,
    resume_id: int,
    payload: RenameResumePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    return document_library_service.rename_resume(
        db,
        user=current_user,
        resume_id=resume_id,
        new_title=payload.title,
        ip_address=_client_ip(request),
    )


@router.get("/resumes/{resume_id}/versions", response_model=list[ResumeVersionOut])
def get_versions(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ResumeVersionOut]:
    return document_library_service.list_resume_versions(
        db, user=current_user, resume_id=resume_id
    )


@router.get("/resumes/{resume_id}/versions/compare", response_model=VersionComparisonOut)
def compare_versions(
    resume_id: int,
    version_a: int = Query(..., ge=1),
    version_b: int = Query(..., ge=1),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VersionComparisonOut:
    return document_library_service.compare_resume_versions(
        db,
        user=current_user,
        resume_id=resume_id,
        version_a_no=version_a,
        version_b_no=version_b,
    )


@router.post("/resumes/{resume_id}/restore", response_model=ResumeDetailOut)
def restore_version(
    request: Request,
    resume_id: int,
    payload: RestoreVersionPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    return document_library_service.restore_resume_version(
        db,
        user=current_user,
        resume_id=resume_id,
        target_version_no=payload.version_no,
        ip_address=_client_ip(request),
    )


@router.post("/resumes/{resume_id}/archive", response_model=ResumeDetailOut)
def archive_resume(
    request: Request,
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    return document_library_service.set_archive_status(
        db, user=current_user, resume_id=resume_id, archived=True, ip_address=_client_ip(request)
    )


@router.post("/resumes/{resume_id}/unarchive", response_model=ResumeDetailOut)
def unarchive_resume(
    request: Request,
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    return document_library_service.set_archive_status(
        db, user=current_user, resume_id=resume_id, archived=False, ip_address=_client_ip(request)
    )


@router.delete("/resumes/{resume_id}", response_model=ApiMessageResponse)
def soft_delete_resume(
    request: Request,
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    document_library_service.soft_delete_resume(
        db, user=current_user, resume_id=resume_id, ip_address=_client_ip(request)
    )
    return ApiMessageResponse(message="Resume moved to Recycle Bin.")


@router.post("/resumes/{resume_id}/restore-deleted", response_model=ResumeDetailOut)
def restore_deleted(
    request: Request,
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeDetailOut:
    return document_library_service.restore_deleted_resume(
        db, user=current_user, resume_id=resume_id, ip_address=_client_ip(request)
    )


@router.delete("/resumes/{resume_id}/permanent", response_model=ApiMessageResponse)
def permanently_delete(
    request: Request,
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApiMessageResponse:
    document_library_service.permanently_delete_resume(
        db, user=current_user, resume_id=resume_id, ip_address=_client_ip(request)
    )
    return ApiMessageResponse(message="Resume permanently deleted.")
