"""Resume upload, SHA-256 deduplication, durable disk storage, and extracted section updates."""

import hashlib
import json
import os
import tempfile
import time
import uuid
from pathlib import Path

from fastapi import status
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import RecussistException
from app.core.text_utils import truncate_utf8_bytes
from app.models.resume import Resume, ResumeSection, ResumeVersion
from app.models.user import User
from app.schemas.resume import (
    ResumeDetailOut,
    ResumeSectionSchema,
    ResumeSummaryOut,
    ResumeVersionOut,
    UpdateExtractedSectionsPayload,
)
from app.security.file_validation import resolve_safe_storage_path, validate_resume_upload
from app.services.activity_log_service import log_activity
from app.services.resume_parser_service import parse_resume_file


def write_bytes_atomically(target_path: Path, data: bytes) -> None:
    """Write file atomically using temp file + fsync + replace with brief Windows lock retry."""
    target_path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=str(target_path.parent), prefix=".tmp_")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        for attempt in range(5):
            try:
                os.replace(tmp_name, target_path)
                break
            except PermissionError:
                if attempt == 4:
                    raise
                time.sleep(0.06)
    except Exception:
        if os.path.exists(tmp_name):
            try:
                os.unlink(tmp_name)
            except OSError:
                pass
        raise


def serialize_resume_summary(resume: Resume) -> ResumeSummaryOut:
    return ResumeSummaryOut(
        id=resume.id,
        title=resume.title,
        category=resume.category,
        original_filename=resume.original_filename,
        file_type=resume.file_type,
        file_size_bytes=resume.file_size_bytes,
        current_version_no=resume.current_version_no,
        latest_ats_score=float(resume.latest_ats_score) if resume.latest_ats_score is not None else None,
        status=resume.status,
        is_deleted=resume.is_deleted,
        template_id=resume.template_id,
        template_key=resume.template.template_key if resume.template else None,
        parent_resume_id=resume.parent_resume_id,
        created_at=resume.created_at,
        updated_at=resume.updated_at,
    )


def get_owned_resume_or_404(db: Session, resume_id: int, user_id: int) -> Resume:
    resume = (
        db.query(Resume)
        .options(
            joinedload(Resume.template),
            joinedload(Resume.versions).joinedload(ResumeVersion.template),
        )
        .filter(Resume.id == resume_id, Resume.owner_user_id == user_id)
        .first()
    )
    if not resume:
        raise RecussistException(
            "Resume document not found or access denied.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="RESUME_NOT_FOUND",
        )
    return resume


def serialize_resume_detail(db: Session, resume: Resume) -> ResumeDetailOut:
    current_version = (
        db.query(ResumeVersion)
        .options(joinedload(ResumeVersion.sections), joinedload(ResumeVersion.template))
        .filter(
            ResumeVersion.resume_id == resume.id,
            ResumeVersion.version_no == resume.current_version_no,
        )
        .first()
    )
    sections_out: list[ResumeSectionSchema] = []
    raw_text = None
    if current_version:
        raw_text = current_version.raw_extracted_text
        for sec in sorted(current_version.sections, key=lambda s: s.sort_order):
            sections_out.append(
                ResumeSectionSchema(
                    section_type=sec.section_type,  # type: ignore[arg-type]
                    section_title=sec.section_title,
                    sort_order=sec.sort_order,
                    is_visible=sec.is_visible,
                    structured_data=json.loads(sec.structured_data_json or "{}"),
                    plain_text=sec.plain_text,
                )
            )

    versions_out = [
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
        for v in sorted(resume.versions, key=lambda item: item.version_no, reverse=True)
    ]

    base = serialize_resume_summary(resume)
    return ResumeDetailOut(
        **base.model_dump(),
        raw_extracted_text=raw_text,
        sections=sections_out,
        versions=versions_out,
    )


def handle_resume_upload(
    db: Session,
    *,
    user: User,
    filename: str,
    content_type: str | None,
    raw_bytes: bytes,
    title: str | None = None,
    allow_duplicate: bool = False,
    ip_address: str | None = None,
) -> ResumeDetailOut:
    """Validate, deduplicate, store securely, parse sections, and commit to Oracle."""
    validated = validate_resume_upload(filename, content_type, raw_bytes)
    file_hash = hashlib.sha256(validated.raw_bytes).hexdigest()

    if not allow_duplicate:
        existing = (
            db.query(Resume)
            .filter(
                Resume.owner_user_id == user.id,
                Resume.file_hash_sha256 == file_hash,
                Resume.is_deleted == False,
            )
            .first()
        )
        if existing:
            raise RecussistException(
                f"This exact file was already uploaded as '{existing.title}'.",
                status_code=status.HTTP_409_CONFLICT,
                error_code="DUPLICATE_RESUME",
                details={"existing_resume_id": existing.id, "existing_title": existing.title},
            )

    extracted = parse_resume_file(validated.raw_bytes, validated.file_type)
    if not extracted.raw_text.strip():
        raise RecussistException(
            "No extractable text was found in this document. Image-only scanned PDFs cannot be parsed cleanly.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="EMPTY_EXTRACTED_TEXT",
        )

    ext = ".pdf" if validated.file_type == "PDF" else ".docx"
    stored_filename = f"{uuid.uuid4().hex}{ext}"
    relative_path = f"resumes/{user.id}/{stored_filename}"
    target_path = resolve_safe_storage_path(relative_path)
    write_bytes_atomically(target_path, validated.raw_bytes)

    resolved_title = (
        truncate_utf8_bytes(title.strip(), 200)
        if title and title.strip()
        else truncate_utf8_bytes(Path(validated.sanitized_original_name).stem, 200) or "Uploaded Resume"
    )

    try:
        resume = Resume(
            owner_user_id=user.id,
            title=resolved_title,
            category="ORIGINAL_UPLOAD",
            original_filename=truncate_utf8_bytes(validated.sanitized_original_name, 255) or "resume",
            stored_filename=stored_filename,
            file_type=validated.file_type,
            mime_type=validated.mime_type,
            file_size_bytes=validated.size_bytes,
            file_hash_sha256=file_hash,
            storage_path=relative_path,
            current_version_no=1,
            status="ACTIVE",
            is_deleted=False,
        )
        db.add(resume)
        db.flush()

        version = ResumeVersion(
            resume_id=resume.id,
            version_no=1,
            change_summary="Initial uploaded resume document",
            stored_filename=stored_filename,
            file_type=validated.file_type,
            file_size_bytes=validated.size_bytes,
            file_hash_sha256=file_hash,
            storage_path=relative_path,
            raw_extracted_text=extracted.raw_text,
            created_by_user_id=user.id,
        )
        db.add(version)
        db.flush()

        for sec in extracted.sections:
            db.add(
                ResumeSection(
                    resume_id=resume.id,
                    resume_version_id=version.id,
                    section_type=sec["section_type"],
                    section_title=truncate_utf8_bytes(sec["section_title"], 120) or "Section",
                    sort_order=sec["sort_order"],
                    is_visible=sec["is_visible"],
                    structured_data_json=json.dumps(sec.get("structured_data") or {}) or "{}",
                    plain_text=(sec.get("plain_text") or None),
                )
            )

        log_activity(
            db,
            user_id=user.id,
            action_type="RESUME_UPLOADED",
            entity_type="RESUME",
            entity_id=resume.id,
            ip_address=ip_address,
            metadata={"file_type": validated.file_type, "word_count": extracted.word_count},
        )
        db.commit()
        db.refresh(resume)
    except Exception:
        db.rollback()
        if target_path.exists():
            target_path.unlink(missing_ok=True)
        raise

    return serialize_resume_detail(db, resume)


def _flatten_sections_to_text(sections: list[ResumeSectionSchema]) -> str:
    parts: list[str] = []
    for sec in sorted(sections, key=lambda s: s.sort_order):
        if not sec.is_visible:
            continue
        parts.append(sec.section_title.upper())
        if sec.plain_text:
            parts.append(sec.plain_text)
        else:
            parts.append(json.dumps(sec.structured_data))
    return "\n\n".join(parts)


def update_extracted_sections_as_new_version(
    db: Session,
    *,
    user: User,
    resume_id: int,
    payload: UpdateExtractedSectionsPayload,
    ip_address: str | None = None,
) -> ResumeDetailOut:
    """Preserve original upload v1 and create a new corrected version with updated sections."""
    resume = get_owned_resume_or_404(db, resume_id, user.id)
    prev_version = (
        db.query(ResumeVersion)
        .filter(
            ResumeVersion.resume_id == resume.id,
            ResumeVersion.version_no == resume.current_version_no,
        )
        .first()
    )
    if not prev_version:
        raise RecussistException(
            "Current resume version record missing.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="VERSION_NOT_FOUND",
        )

    new_version_no = resume.current_version_no + 1
    plain_text = _flatten_sections_to_text(payload.sections)

    new_version = ResumeVersion(
        resume_id=resume.id,
        version_no=new_version_no,
        template_id=prev_version.template_id,
        change_summary=payload.change_summary,
        stored_filename=prev_version.stored_filename,
        file_type=prev_version.file_type,
        file_size_bytes=prev_version.file_size_bytes,
        file_hash_sha256=prev_version.file_hash_sha256,
        storage_path=prev_version.storage_path,
        raw_extracted_text=plain_text,
        created_by_user_id=user.id,
    )
    db.add(new_version)
    db.flush()

    for idx, sec in enumerate(payload.sections):
        db.add(
            ResumeSection(
                resume_id=resume.id,
                resume_version_id=new_version.id,
                section_type=sec.section_type,
                section_title=sec.section_title,
                sort_order=idx,
                is_visible=sec.is_visible,
                structured_data_json=json.dumps(sec.structured_data),
                plain_text=sec.plain_text or "",
            )
        )

    resume.current_version_no = new_version_no
    log_activity(
        db,
        user_id=user.id,
        action_type="RESUME_EXTRACTION_CORRECTED",
        entity_type="RESUME",
        entity_id=resume.id,
        ip_address=ip_address,
        metadata={"new_version_no": new_version_no},
    )
    db.commit()
    db.refresh(resume)
    return serialize_resume_detail(db, resume)
