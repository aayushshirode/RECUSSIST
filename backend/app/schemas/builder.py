"""Pydantic schemas for Resume Builder, Templates, and Library/Version Management."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.resume import ResumeSectionSchema


class ResumeTemplateOut(BaseModel):
    id: int
    template_key: str
    name: str
    description: str
    category_tag: str
    layout_config: dict


class BuilderCreateResumePayload(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    template_key: str = Field(default="modern-professional", min_length=2, max_length=64)
    sections: list[ResumeSectionSchema] = Field(..., min_length=1)
    change_summary: str = Field(default="Created in Resume Builder", max_length=500)


class BuilderUpdateResumePayload(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    template_key: str = Field(..., min_length=2, max_length=64)
    sections: list[ResumeSectionSchema] = Field(..., min_length=1)
    change_summary: str = Field(default="Updated in Resume Builder", max_length=500)
    save_mode: Literal["new_version", "new_updated_copy"] = "new_version"


class RenameResumePayload(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)


class VersionDiffItem(BaseModel):
    section_type: str
    section_title: str
    status: Literal["UNCHANGED", "ADDED", "REMOVED", "MODIFIED"]
    version_a_text: str
    version_b_text: str


class VersionComparisonOut(BaseModel):
    resume_id: int
    resume_title: str
    version_a: int
    version_b: int
    diffs: list[VersionDiffItem]


class RestoreVersionPayload(BaseModel):
    version_no: int = Field(..., ge=1)


class LibraryListResponse(BaseModel):
    items: list[dict]
    total: int
    counts_by_category: dict[str, int]
    trash_count: int
    generated_at: datetime | None = None
