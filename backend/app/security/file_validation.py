"""Strict file upload validation (magic bytes, structure, zip safety, path traversal guard)."""

import io
import os
import re
import zipfile
from dataclasses import dataclass
from pathlib import Path

import fitz  # PyMuPDF
from docx import Document
from fastapi import status

from app.core.config import get_settings
from app.core.exceptions import RecussistException

ALLOWED_RESUME_EXTENSIONS = {".pdf", ".docx"}
ALLOWED_PDF_MIMES = {"application/pdf", "application/x-pdf", "application/octet-stream"}
ALLOWED_DOCX_MIMES = {
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
    "application/zip",
}

ALLOWED_AVATAR_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
MAX_AVATAR_BYTES = 2 * 1024 * 1024
MAX_DOCX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024


@dataclass
class ValidatedResumeFile:
    sanitized_original_name: str
    file_type: str  # "PDF" or "DOCX"
    mime_type: str
    size_bytes: int
    raw_bytes: bytes


def sanitize_display_filename(filename: str) -> str:
    """Strip directory components and dangerous characters from display filename."""
    base = os.path.basename(filename or "resume").strip()
    cleaned = re.sub(r"[^A-Za-z0-9._ -]+", "_", base)
    return cleaned[:200] or "resume"


def resolve_safe_storage_path(relative_or_target: str | Path, subdir: str | None = None) -> Path:
    """Resolve storage path and strictly block path traversal outside STORAGE_ROOT."""
    settings = get_settings()
    root = settings.storage_path
    if subdir:
        root = (root / subdir).resolve()
    target = (root / relative_or_target).resolve() if not Path(relative_or_target).is_absolute() else Path(relative_or_target).resolve()
    if not target.is_relative_to(settings.storage_path):
        raise RecussistException(
            "Invalid storage path access denied.",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="PATH_TRAVERSAL_BLOCKED",
        )
    return target


def validate_resume_upload(filename: str, content_type: str | None, raw_bytes: bytes) -> ValidatedResumeFile:
    """Validate uploaded PDF/DOCX bytes using extension, size, magic signature, and structural parsing."""
    settings = get_settings()
    if not raw_bytes:
        raise RecussistException(
            "Uploaded file is empty.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="EMPTY_FILE",
        )

    if len(raw_bytes) > settings.max_upload_bytes:
        raise RecussistException(
            f"File size exceeds the maximum limit of {settings.MAX_UPLOAD_SIZE_MB} MB.",
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            error_code="FILE_TOO_LARGE",
        )

    safe_name = sanitize_display_filename(filename)
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_RESUME_EXTENSIONS:
        raise RecussistException(
            "Unsupported file extension. Only PDF and DOCX resumes are allowed.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="UNSUPPORTED_FILE_TYPE",
        )

    declared_mime = (content_type or "").split(";")[0].strip().lower()

    if ext == ".pdf":
        if declared_mime and declared_mime not in ALLOWED_PDF_MIMES:
            raise RecussistException(
                "Invalid MIME type for PDF upload.",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="INVALID_MIME_TYPE",
            )
        if not raw_bytes.lstrip()[:5].startswith(b"%PDF-"):
            raise RecussistException(
                "File content does not match PDF signature (%PDF-).",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="INVALID_FILE_SIGNATURE",
            )
        try:
            with fitz.open(stream=raw_bytes, filetype="pdf") as doc:
                if doc.needs_pass:
                    raise RecussistException(
                        "Password-protected PDFs are not supported. Please upload an unlocked PDF.",
                        status_code=status.HTTP_400_BAD_REQUEST,
                        error_code="ENCRYPTED_PDF",
                    )
                if doc.page_count == 0 or doc.page_count > 20:
                    raise RecussistException(
                        "Resume PDF must contain between 1 and 20 pages.",
                        status_code=status.HTTP_400_BAD_REQUEST,
                        error_code="INVALID_PAGE_COUNT",
                    )
        except RecussistException:
            raise
        except Exception as exc:
            raise RecussistException(
                "The uploaded PDF file appears corrupted or unreadable.",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="CORRUPT_PDF",
            ) from exc

        return ValidatedResumeFile(
            sanitized_original_name=safe_name,
            file_type="PDF",
            mime_type="application/pdf",
            size_bytes=len(raw_bytes),
            raw_bytes=raw_bytes,
        )

    # Validate DOCX
    if declared_mime and declared_mime not in ALLOWED_DOCX_MIMES:
        raise RecussistException(
            "Invalid MIME type for DOCX upload.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INVALID_MIME_TYPE",
        )
    if not raw_bytes.startswith(b"PK\x03\x04"):
        raise RecussistException(
            "File content does not match DOCX archive signature.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INVALID_FILE_SIGNATURE",
        )
    try:
        with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
            names = set(zf.namelist())
            if "[Content_Types].xml" not in names or "word/document.xml" not in names:
                raise RecussistException(
                    "Uploaded archive is not a valid Word DOCX document.",
                    status_code=status.HTTP_400_BAD_REQUEST,
                    error_code="INVALID_DOCX_STRUCTURE",
                )
            total_uncompressed = sum(info.file_size for info in zf.infolist())
            if total_uncompressed > MAX_DOCX_UNCOMPRESSED_BYTES:
                raise RecussistException(
                    "DOCX archive exceeds safe decompression size limit.",
                    status_code=status.HTTP_400_BAD_REQUEST,
                    error_code="DOCX_UNSAFE_SIZE",
                )
        Document(io.BytesIO(raw_bytes))
    except RecussistException:
        raise
    except Exception as exc:
        raise RecussistException(
            "The uploaded DOCX file appears corrupted or invalid.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="CORRUPT_DOCX",
        ) from exc

    return ValidatedResumeFile(
        sanitized_original_name=safe_name,
        file_type="DOCX",
        mime_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        size_bytes=len(raw_bytes),
        raw_bytes=raw_bytes,
    )


def validate_avatar_upload(filename: str, raw_bytes: bytes) -> tuple[str, bytes]:
    """Validate uploaded avatar image using magic bytes and strict size bounds."""
    if not raw_bytes or len(raw_bytes) > MAX_AVATAR_BYTES:
        raise RecussistException(
            "Avatar image must be non-empty and under 2 MB.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INVALID_AVATAR_SIZE",
        )

    ext = Path(sanitize_display_filename(filename)).suffix.lower()
    if ext not in ALLOWED_AVATAR_EXTENSIONS:
        raise RecussistException(
            "Avatar must be PNG, JPG, JPEG, or WEBP.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="UNSUPPORTED_AVATAR_TYPE",
        )

    is_png = raw_bytes.startswith(b"\x89PNG\r\n\x1a\n")
    is_jpeg = raw_bytes.startswith(b"\xff\xd8\xff")
    is_webp = raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP"

    if not (is_png or is_jpeg or is_webp):
        raise RecussistException(
            "Avatar image content does not match a valid image format.",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="INVALID_AVATAR_SIGNATURE",
        )

    normalized_ext = ".png" if is_png else (".jpg" if is_jpeg else ".webp")
    return normalized_ext, raw_bytes
