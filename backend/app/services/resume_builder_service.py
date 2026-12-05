"""Resume Builder service: create new resumes, update existing ones safely, and render PDFs."""

import hashlib
import json
import uuid

from fastapi import status
from sqlalchemy.orm import Session

from app.core.exceptions import RecussistException
from app.core.text_utils import truncate_utf8_bytes
from app.models.resume import Resume, ResumeSection, ResumeTemplate, ResumeVersion
from app.models.user import User
from app.schemas.builder import (
    BuilderCreateResumePayload,
    BuilderUpdateResumePayload,
    ResumeTemplateOut,
)
from app.schemas.resume import ResumeDetailOut, ResumeSectionSchema
from app.security.file_validation import resolve_safe_storage_path
from app.services.activity_log_service import log_activity
from app.services.pdf_generator_service import generate_resume_pdf_bytes
from app.services.resume_upload_service import (
    _flatten_sections_to_text,
    get_owned_resume_or_404,
    serialize_resume_detail,
    write_bytes_atomically,
)


def list_active_templates(db: Session) -> list[ResumeTemplateOut]:
    rows = (
        db.query(ResumeTemplate)
        .filter(ResumeTemplate.is_active == True)
        .order_by(ResumeTemplate.id.asc())
        .all()
    )
    return [
        ResumeTemplateOut(
            id=r.id,
            template_key=r.template_key,
            name=r.name,
            description=r.description,
            category_tag=r.category_tag,
            layout_config=json.loads(r.layout_config_json or "{}"),
        )
        for r in rows
    ]


def _get_template_by_key(db: Session, template_key: str) -> ResumeTemplate:
    tpl = (
        db.query(ResumeTemplate)
        .filter(ResumeTemplate.template_key == template_key, ResumeTemplate.is_active == True)
        .first()
    )
    if not tpl:
        raise RecussistException(
            f"Resume template '{template_key}' does not exist.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="TEMPLATE_NOT_FOUND",
        )
    return tpl


def _build_plain_text_for_section(sec: ResumeSectionSchema) -> str:
    if sec.plain_text and sec.plain_text.strip():
        return sec.plain_text.strip()
    data = sec.structured_data or {}
    if sec.section_type == "PERSONAL_INFO":
        return " | ".join(str(v) for v in data.values() if v)
    if "text" in data:
        return str(data["text"])
    if "items" in data and isinstance(data["items"], list):
        lines: list[str] = []
        for item in data["items"]:
            if isinstance(item, dict):
                lines.append(" ".join(str(v) for v in item.values() if v))
            else:
                lines.append(str(item))
        return "\n".join(lines)
    return json.dumps(data)


def create_resume_from_builder(
    db: Session,
    *,
    user: User,
    payload: BuilderCreateResumePayload,
    ip_address: str | None = None,
) -> ResumeDetailOut:
    """Create a brand new structured resume, generate its A4 PDF, and save to Oracle & storage."""
    template = _get_template_by_key(db, payload.template_key)
    pdf_bytes = generate_resume_pdf_bytes(template.template_key, payload.sections)
    file_hash = hashlib.sha256(pdf_bytes).hexdigest()

    stored_filename = f"{uuid.uuid4().hex}.pdf"
    relative_path = f"resumes/{user.id}/{stored_filename}"
    target_path = resolve_safe_storage_path(relative_path)
    write_bytes_atomically(target_path, pdf_bytes)

    clean_title = truncate_utf8_bytes(" ".join(payload.title.strip().split()), 200) or "Resume"
    original_filename = truncate_utf8_bytes(f"{clean_title.replace(' ', '_')}.pdf", 255) or "resume.pdf"
    plain_text = _flatten_sections_to_text(payload.sections)

    try:
        resume = Resume(
            owner_user_id=user.id,
            template_id=template.id,
            title=clean_title,
            category="CREATED_NEW",
            original_filename=original_filename,
            stored_filename=stored_filename,
            file_type="PDF",
            mime_type="application/pdf",
            file_size_bytes=len(pdf_bytes),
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
            template_id=template.id,
            change_summary=payload.change_summary,
            stored_filename=stored_filename,
            file_type="PDF",
            file_size_bytes=len(pdf_bytes),
            file_hash_sha256=file_hash,
            storage_path=relative_path,
            raw_extracted_text=plain_text,
            created_by_user_id=user.id,
        )
        db.add(version)
        db.flush()

        for idx, sec in enumerate(payload.sections):
            db.add(
                ResumeSection(
                    resume_id=resume.id,
                    resume_version_id=version.id,
                    section_type=sec.section_type,
                    section_title=sec.section_title,
                    sort_order=idx,
                    is_visible=sec.is_visible,
                    structured_data_json=json.dumps(sec.structured_data),
                    plain_text=_build_plain_text_for_section(sec),
                )
            )

        log_activity(
            db,
            user_id=user.id,
            action_type="RESUME_CREATED_BUILDER",
            entity_type="RESUME",
            entity_id=resume.id,
            ip_address=ip_address,
            metadata={"template_key": template.template_key},
        )
        db.commit()
        db.refresh(resume)
    except Exception:
        db.rollback()
        if target_path.exists():
            target_path.unlink(missing_ok=True)
        raise

    return serialize_resume_detail(db, resume)


def update_resume_from_builder(
    db: Session,
    *,
    user: User,
    resume_id: int,
    payload: BuilderUpdateResumePayload,
    ip_address: str | None = None,
) -> ResumeDetailOut:
    """Update an existing resume safely as either a new version or a linked UPDATED_RESUME copy."""
    source_resume = get_owned_resume_or_404(db, resume_id, user.id)
    template = _get_template_by_key(db, payload.template_key)

    pdf_bytes = generate_resume_pdf_bytes(template.template_key, payload.sections)
    file_hash = hashlib.sha256(pdf_bytes).hexdigest()
    stored_filename = f"{uuid.uuid4().hex}.pdf"
    relative_path = f"resumes/{user.id}/{stored_filename}"
    target_path = resolve_safe_storage_path(relative_path)
    write_bytes_atomically(target_path, pdf_bytes)
    plain_text = _flatten_sections_to_text(payload.sections)

    try:
        # Never overwrite an original uploaded file silently; branch as UPDATED_RESUME or append version
        if payload.save_mode == "new_updated_copy":
            new_title = (
                " ".join(payload.title.strip().split())[:200]
                if payload.title
                else f"{source_resume.title} (Updated)"[:200]
            )
            new_resume = Resume(
                owner_user_id=user.id,
                parent_resume_id=source_resume.id,
                template_id=template.id,
                title=new_title,
                category="UPDATED_RESUME",
                original_filename=f"{new_title.replace(' ', '_')}.pdf"[:255],
                stored_filename=stored_filename,
                file_type="PDF",
                mime_type="application/pdf",
                file_size_bytes=len(pdf_bytes),
                file_hash_sha256=file_hash,
                storage_path=relative_path,
                current_version_no=1,
                status="ACTIVE",
                is_deleted=False,
            )
            db.add(new_resume)
            db.flush()

            version = ResumeVersion(
                resume_id=new_resume.id,
                version_no=1,
                template_id=template.id,
                change_summary=payload.change_summary,
                stored_filename=stored_filename,
                file_type="PDF",
                file_size_bytes=len(pdf_bytes),
                file_hash_sha256=file_hash,
                storage_path=relative_path,
                raw_extracted_text=plain_text,
                created_by_user_id=user.id,
            )
            db.add(version)
            db.flush()

            for idx, sec in enumerate(payload.sections):
                db.add(
                    ResumeSection(
                        resume_id=new_resume.id,
                        resume_version_id=version.id,
                        section_type=sec.section_type,
                        section_title=sec.section_title,
                        sort_order=idx,
                        is_visible=sec.is_visible,
                        structured_data_json=json.dumps(sec.structured_data),
                        plain_text=_build_plain_text_for_section(sec),
                    )
                )

            log_activity(
                db,
                user_id=user.id,
                action_type="RESUME_UPDATED_COPY_CREATED",
                entity_type="RESUME",
                entity_id=new_resume.id,
                ip_address=ip_address,
                metadata={"parent_resume_id": source_resume.id, "template_key": template.template_key},
            )
            db.commit()
            db.refresh(new_resume)
            return serialize_resume_detail(db, new_resume)

        # Append immutable new version onto existing resume
        next_vno = source_resume.current_version_no + 1
        version = ResumeVersion(
            resume_id=source_resume.id,
            version_no=next_vno,
            template_id=template.id,
            change_summary=payload.change_summary,
            stored_filename=stored_filename,
            file_type="PDF",
            file_size_bytes=len(pdf_bytes),
            file_hash_sha256=file_hash,
            storage_path=relative_path,
            raw_extracted_text=plain_text,
            created_by_user_id=user.id,
        )
        db.add(version)
        db.flush()

        for idx, sec in enumerate(payload.sections):
            db.add(
                ResumeSection(
                    resume_id=source_resume.id,
                    resume_version_id=version.id,
                    section_type=sec.section_type,
                    section_title=sec.section_title,
                    sort_order=idx,
                    is_visible=sec.is_visible,
                    structured_data_json=json.dumps(sec.structured_data),
                    plain_text=_build_plain_text_for_section(sec),
                )
            )

        if payload.title:
            source_resume.title = " ".join(payload.title.strip().split())[:200]
        if source_resume.category == "ORIGINAL_UPLOAD":
            source_resume.category = "UPDATED_RESUME"
        source_resume.template_id = template.id
        source_resume.stored_filename = stored_filename
        source_resume.file_type = "PDF"
        source_resume.mime_type = "application/pdf"
        source_resume.file_size_bytes = len(pdf_bytes)
        source_resume.file_hash_sha256 = file_hash
        source_resume.storage_path = relative_path
        source_resume.current_version_no = next_vno

        log_activity(
            db,
            user_id=user.id,
            action_type="RESUME_VERSION_SAVED",
            entity_type="RESUME",
            entity_id=source_resume.id,
            ip_address=ip_address,
            metadata={"version_no": next_vno, "template_key": template.template_key},
        )
        db.commit()
        db.refresh(source_resume)
        return serialize_resume_detail(db, source_resume)
    except Exception:
        db.rollback()
        if target_path.exists():
            target_path.unlink(missing_ok=True)
        raise
