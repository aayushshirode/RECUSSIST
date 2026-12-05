"""Central Resume Library, Versioning, Diff Comparison, Archive, and Recycle Bin service."""

import hashlib
import json
import uuid
from datetime import date, datetime, time

from fastapi import status
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import RecussistException
from app.core.text_utils import truncate_utf8_bytes
from app.database.base import utc_now_naive
from app.models.resume import Resume, ResumeSection, ResumeVersion
from app.models.user import User
from app.schemas.builder import LibraryListResponse, VersionComparisonOut, VersionDiffItem
from app.schemas.resume import ResumeDetailOut, ResumeSectionSchema, ResumeVersionOut
from app.security.file_validation import resolve_safe_storage_path
from app.services.activity_log_service import log_activity
from app.services.pdf_generator_service import generate_resume_pdf_bytes
from app.services.resume_upload_service import (
    _flatten_sections_to_text,
    get_owned_resume_or_404,
    serialize_resume_detail,
    serialize_resume_summary,
    write_bytes_atomically,
)


def list_library_resumes(
    db: Session,
    *,
    user: User,
    search: str | None = None,
    category: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    include_deleted: bool = False,
) -> LibraryListResponse:
    """List owned resumes with search, category, date range, and recycle bin filtering."""
    if date_from and date_to and date_from > date_to:
        raise RecussistException(
            "Start date cannot be later than end date.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INVALID_DATE_RANGE",
        )

    all_user_resumes = (
        db.query(Resume)
        .options(joinedload(Resume.template))
        .filter(Resume.owner_user_id == user.id)
        .order_by(Resume.updated_at.desc())
        .all()
    )

    counts = {
        "ALL_ACTIVE": 0,
        "ORIGINAL_UPLOAD": 0,
        "CREATED_NEW": 0,
        "UPDATED_RESUME": 0,
        "ARCHIVED": 0,
    }
    trash_count = 0
    for r in all_user_resumes:
        if r.is_deleted:
            trash_count += 1
        else:
            if r.status == "ARCHIVED" or r.category == "ARCHIVED":
                counts["ARCHIVED"] += 1
            else:
                counts["ALL_ACTIVE"] += 1
                if r.category in counts:
                    counts[r.category] += 1

    filtered = []
    search_low = search.strip().lower() if search and search.strip() else None

    for r in all_user_resumes:
        if include_deleted:
            if not r.is_deleted:
                continue
        else:
            if r.is_deleted:
                continue
            if category == "ARCHIVED":
                if r.status != "ARCHIVED" and r.category != "ARCHIVED":
                    continue
            elif category and category != "ALL_ACTIVE":
                if r.status == "ARCHIVED" or r.category != category:
                    continue
            elif category == "ALL_ACTIVE":
                if r.status == "ARCHIVED":
                    continue

        if search_low:
            if search_low not in r.title.lower() and search_low not in r.original_filename.lower():
                continue

        if date_from and r.created_at < datetime.combine(date_from, time.min):
            continue
        if date_to and r.created_at > datetime.combine(date_to, time.max):
            continue

        filtered.append(serialize_resume_summary(r).model_dump())

    return LibraryListResponse(
        items=filtered,
        total=len(filtered),
        counts_by_category=counts,
        trash_count=trash_count,
        generated_at=utc_now_naive(),
    )


def rename_resume(
    db: Session,
    *,
    user: User,
    resume_id: int,
    new_title: str,
    ip_address: str | None = None,
) -> ResumeDetailOut:
    resume = get_owned_resume_or_404(db, resume_id, user.id)
    cleaned = " ".join(new_title.strip().split())[:200]
    if len(cleaned) < 2:
        raise RecussistException(
            "Resume title must be at least 2 characters.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INVALID_TITLE",
        )
    resume.title = cleaned
    log_activity(
        db,
        user_id=user.id,
        action_type="RESUME_RENAMED",
        entity_type="RESUME",
        entity_id=resume.id,
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(resume)
    return serialize_resume_detail(db, resume)


def list_resume_versions(
    db: Session, *, user: User, resume_id: int
) -> list[ResumeVersionOut]:
    resume = get_owned_resume_or_404(db, resume_id, user.id)
    versions = (
        db.query(ResumeVersion)
        .filter(ResumeVersion.resume_id == resume.id)
        .order_by(ResumeVersion.version_no.desc())
        .all()
    )
    return [
        ResumeVersionOut(
            id=v.id,
            version_no=v.version_no,
            template_id=v.template_id,
            template_key=v.template.template_key if v.template else None,
            change_summary=v.change_summary,
            stored_filename=v.stored_filename,
            file_type=v.file_type,
            file_size_bytes=v.file_size_bytes,
            created_at=v.created_at,
        )
        for v in versions
    ]


def compare_resume_versions(
    db: Session,
    *,
    user: User,
    resume_id: int,
    version_a_no: int,
    version_b_no: int,
) -> VersionComparisonOut:
    """Compare structured sections of two versions of an owned resume."""
    resume = get_owned_resume_or_404(db, resume_id, user.id)
    va = (
        db.query(ResumeVersion)
        .filter(ResumeVersion.resume_id == resume.id, ResumeVersion.version_no == version_a_no)
        .first()
    )
    vb = (
        db.query(ResumeVersion)
        .filter(ResumeVersion.resume_id == resume.id, ResumeVersion.version_no == version_b_no)
        .first()
    )
    if not va or not vb:
        raise RecussistException(
            "One or both requested resume versions do not exist.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="VERSION_NOT_FOUND",
        )

    map_a = {s.section_type: s for s in va.sections}
    map_b = {s.section_type: s for s in vb.sections}

    ordered_keys = list(dict.fromkeys([*(s.section_type for s in va.sections), *(s.section_type for s in vb.sections)]))
    diffs: list[VersionDiffItem] = []

    for sec_type in ordered_keys:
        sa = map_a.get(sec_type)
        sb = map_b.get(sec_type)
        txt_a = (sa.plain_text or sa.structured_data_json or "").strip() if sa else ""
        txt_b = (sb.plain_text or sb.structured_data_json or "").strip() if sb else ""
        title = sb.section_title if sb else (sa.section_title if sa else sec_type)

        if sa and not sb:
            diff_status = "REMOVED"
        elif sb and not sa:
            diff_status = "ADDED"
        elif txt_a == txt_b and (sa.structured_data_json == sb.structured_data_json):
            diff_status = "UNCHANGED"
        else:
            diff_status = "MODIFIED"

        diffs.append(
            VersionDiffItem(
                section_type=sec_type,
                section_title=title,
                status=diff_status,  # type: ignore[arg-type]
                version_a_text=txt_a,
                version_b_text=txt_b,
            )
        )

    return VersionComparisonOut(
        resume_id=resume.id,
        resume_title=resume.title,
        version_a=version_a_no,
        version_b=version_b_no,
        diffs=diffs,
    )


def restore_resume_version(
    db: Session,
    *,
    user: User,
    resume_id: int,
    target_version_no: int,
    ip_address: str | None = None,
) -> ResumeDetailOut:
    """Restore an earlier version into a new current version vN+1 without losing history."""
    resume = get_owned_resume_or_404(db, resume_id, user.id)
    target = (
        db.query(ResumeVersion)
        .filter(
            ResumeVersion.resume_id == resume.id,
            ResumeVersion.version_no == target_version_no,
        )
        .first()
    )
    if not target:
        raise RecussistException(
            f"Version v{target_version_no} does not exist for this resume.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="VERSION_NOT_FOUND",
        )

    next_vno = resume.current_version_no + 1
    restored_sections = [
        ResumeSectionSchema(
            section_type=s.section_type,  # type: ignore[arg-type]
            section_title=s.section_title,
            sort_order=s.sort_order,
            is_visible=s.is_visible,
            structured_data=json.loads(s.structured_data_json or "{}"),
            plain_text=s.plain_text,
        )
        for s in sorted(target.sections, key=lambda x: x.sort_order)
    ]

    # Copy original stored bytes or re-render PDF if template exists
    src_path = resolve_safe_storage_path(target.storage_path)
    if src_path.exists():
        file_bytes = src_path.read_bytes()
        file_type = target.file_type
        ext = ".pdf" if file_type == "PDF" else ".docx"
    else:
        tpl_key = target.template.template_key if target.template else "modern-professional"
        file_bytes = generate_resume_pdf_bytes(tpl_key, restored_sections)
        file_type = "PDF"
        ext = ".pdf"

    stored_filename = f"{uuid.uuid4().hex}{ext}"
    relative_path = f"resumes/{user.id}/{stored_filename}"
    dest_path = resolve_safe_storage_path(relative_path)
    write_bytes_atomically(dest_path, file_bytes)
    file_hash = hashlib.sha256(file_bytes).hexdigest()

    try:
        new_version = ResumeVersion(
            resume_id=resume.id,
            version_no=next_vno,
            template_id=target.template_id,
            change_summary=f"Restored from version v{target_version_no}",
            stored_filename=stored_filename,
            file_type=file_type,
            file_size_bytes=len(file_bytes),
            file_hash_sha256=file_hash,
            storage_path=relative_path,
            raw_extracted_text=target.raw_extracted_text or _flatten_sections_to_text(restored_sections),
            created_by_user_id=user.id,
        )
        db.add(new_version)
        db.flush()

        for sec in restored_sections:
            db.add(
                ResumeSection(
                    resume_id=resume.id,
                    resume_version_id=new_version.id,
                    section_type=sec.section_type,
                    section_title=sec.section_title,
                    sort_order=sec.sort_order,
                    is_visible=sec.is_visible,
                    structured_data_json=json.dumps(sec.structured_data),
                    plain_text=sec.plain_text,
                )
            )

        resume.current_version_no = next_vno
        resume.template_id = target.template_id
        resume.stored_filename = stored_filename
        resume.file_type = file_type
        resume.file_size_bytes = len(file_bytes)
        resume.file_hash_sha256 = file_hash
        resume.storage_path = relative_path

        log_activity(
            db,
            user_id=user.id,
            action_type="RESUME_VERSION_RESTORED",
            entity_type="RESUME",
            entity_id=resume.id,
            ip_address=ip_address,
            metadata={"restored_from": target_version_no, "new_version_no": next_vno},
        )
        db.commit()
        db.refresh(resume)
    except Exception:
        db.rollback()
        if dest_path.exists():
            dest_path.unlink(missing_ok=True)
        raise

    return serialize_resume_detail(db, resume)


def set_archive_status(
    db: Session,
    *,
    user: User,
    resume_id: int,
    archived: bool,
    ip_address: str | None = None,
) -> ResumeDetailOut:
    resume = get_owned_resume_or_404(db, resume_id, user.id)
    if resume.is_deleted:
        raise RecussistException(
            "Restore document from Recycle Bin before changing archive status.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="RESUME_IN_TRASH",
        )
    resume.status = "ARCHIVED" if archived else "ACTIVE"
    log_activity(
        db,
        user_id=user.id,
        action_type="RESUME_ARCHIVED" if archived else "RESUME_UNARCHIVED",
        entity_type="RESUME",
        entity_id=resume.id,
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(resume)
    return serialize_resume_detail(db, resume)


def soft_delete_resume(
    db: Session, *, user: User, resume_id: int, ip_address: str | None = None
) -> None:
    resume = get_owned_resume_or_404(db, resume_id, user.id)
    resume.is_deleted = True
    resume.status = "DELETED"
    resume.deleted_at = utc_now_naive()
    log_activity(
        db,
        user_id=user.id,
        action_type="RESUME_MOVED_TO_TRASH",
        entity_type="RESUME",
        entity_id=resume.id,
        ip_address=ip_address,
    )
    db.commit()


def restore_deleted_resume(
    db: Session, *, user: User, resume_id: int, ip_address: str | None = None
) -> ResumeDetailOut:
    resume = get_owned_resume_or_404(db, resume_id, user.id)
    resume.is_deleted = False
    resume.status = "ACTIVE"
    resume.deleted_at = None
    log_activity(
        db,
        user_id=user.id,
        action_type="RESUME_RESTORED_FROM_TRASH",
        entity_type="RESUME",
        entity_id=resume.id,
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(resume)
    return serialize_resume_detail(db, resume)


def permanently_delete_resume(
    db: Session, *, user: User, resume_id: int, ip_address: str | None = None
) -> None:
    resume = get_owned_resume_or_404(db, resume_id, user.id)
    if not resume.is_deleted:
        raise RecussistException(
            "Move the document to Recycle Bin before permanent deletion.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="NOT_IN_RECYCLE_BIN",
        )

    storage_paths = {v.storage_path for v in resume.versions}
    storage_paths.add(resume.storage_path)

    log_activity(
        db,
        user_id=user.id,
        action_type="RESUME_PERMANENTLY_DELETED",
        entity_type="RESUME",
        entity_id=resume.id,
        ip_address=ip_address,
    )
    db.delete(resume)
    db.commit()

    # Safely unlink physical files no longer referenced by any version
    for rel in storage_paths:
        if not rel:
            continue
        still_used = (
            db.query(ResumeVersion).filter(ResumeVersion.storage_path == rel).first()
        )
        if not still_used:
            target = resolve_safe_storage_path(rel)
            if target.exists():
                target.unlink(missing_ok=True)
