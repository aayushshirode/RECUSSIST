"""Pydantic schemas for User Profile, Settings, Dashboard, Resume Upload, and Structured Sections."""

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.auth import (
    OCCUPATION_OPTIONS,
    PROFESSION_OPTIONS,
    UserOut,
    validate_strong_password,
)

SECTION_TYPES = (
    "PERSONAL_INFO",
    "SUMMARY",
    "EDUCATION",
    "TECHNICAL_SKILLS",
    "SOFT_SKILLS",
    "EXPERIENCE",
    "INTERNSHIPS",
    "PROJECTS",
    "CERTIFICATIONS",
    "ACHIEVEMENTS",
    "LANGUAGES",
    "ADDITIONAL",
)


class ProfileUpdatePayload(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    date_of_birth: date
    occupation: str = Field(..., min_length=2, max_length=80)
    profession: str = Field(..., min_length=2, max_length=80)
    specialization: str = Field(..., min_length=2, max_length=150)
    target_role: str | None = Field(default=None, max_length=150)
    bio: str | None = Field(default=None, max_length=2000)
    linkedin_url: str | None = Field(default=None, max_length=500)
    github_url: str | None = Field(default=None, max_length=500)
    portfolio_url: str | None = Field(default=None, max_length=500)
    location: str | None = Field(default=None, max_length=150)

    @field_validator("occupation")
    @classmethod
    def check_occupation(cls, v: str) -> str:
        if v not in OCCUPATION_OPTIONS:
            raise ValueError("Invalid occupation selection.")
        return v

    @field_validator("profession")
    @classmethod
    def check_profession(cls, v: str) -> str:
        if v not in PROFESSION_OPTIONS:
            raise ValueError("Invalid profession selection.")
        return v

    @field_validator("target_role", "bio", "linkedin_url", "github_url", "portfolio_url", "location")
    @classmethod
    def normalize_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned if cleaned else None


class ChangePasswordPayload(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str
    confirm_password: str

    @field_validator("new_password")
    @classmethod
    def check_strength(cls, v: str) -> str:
        return validate_strong_password(v)

    @model_validator(mode="after")
    def check_match(self) -> "ChangePasswordPayload":
        if self.new_password != self.confirm_password:
            raise ValueError("New passwords do not match.")
        return self


class ToggleTwoFactorPayload(BaseModel):
    enabled: bool


class DeleteAccountPayload(BaseModel):
    password: str = Field(..., min_length=1)
    confirmation_text: str = Field(..., min_length=1)


class ActiveSessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ip_address: str | None = None
    user_agent: str | None = None
    created_at: datetime
    expires_at: datetime
    is_current: bool = False


class SettingsOverviewOut(BaseModel):
    user: UserOut
    active_sessions: list[ActiveSessionOut]
    ai_configured: bool
    ai_model: str
    sms_provider: str


class ResumeSectionSchema(BaseModel):
    section_type: Literal[
        "PERSONAL_INFO",
        "SUMMARY",
        "EDUCATION",
        "TECHNICAL_SKILLS",
        "SOFT_SKILLS",
        "EXPERIENCE",
        "INTERNSHIPS",
        "PROJECTS",
        "CERTIFICATIONS",
        "ACHIEVEMENTS",
        "LANGUAGES",
        "ADDITIONAL",
    ]
    section_title: str = Field(..., min_length=1, max_length=120)
    sort_order: int = Field(default=0, ge=0, le=100)
    is_visible: bool = True
    structured_data: dict[str, Any] = Field(default_factory=dict)
    plain_text: str | None = None


class ResumeVersionOut(BaseModel):
    id: int
    version_no: int
    template_id: int | None = None
    template_key: str | None = None
    change_summary: str | None = None
    stored_filename: str
    file_type: str
    file_size_bytes: int
    created_at: datetime


class ResumeSummaryOut(BaseModel):
    id: int
    title: str
    category: str
    original_filename: str
    file_type: str
    file_size_bytes: int
    current_version_no: int
    latest_ats_score: float | None = None
    status: str
    is_deleted: bool
    template_id: int | None = None
    template_key: str | None = None
    parent_resume_id: int | None = None
    created_at: datetime
    updated_at: datetime


class ResumeDetailOut(ResumeSummaryOut):
    raw_extracted_text: str | None = None
    sections: list[ResumeSectionSchema]
    versions: list[ResumeVersionOut]


class UpdateExtractedSectionsPayload(BaseModel):
    sections: list[ResumeSectionSchema] = Field(..., min_length=1)
    change_summary: str = Field(
        default="Reviewed and corrected extracted resume details",
        max_length=500,
    )


class DashboardAnalysisPreview(BaseModel):
    id: int
    resume_id: int
    resume_title: str
    overall_score: float
    job_match_percentage: float | None = None
    job_title: str | None = None
    ai_status: str
    created_at: datetime


class ActivityLogOut(BaseModel):
    id: int
    action_type: str
    entity_type: str | None = None
    entity_id: int | None = None
    status: str
    created_at: datetime


class DashboardOverviewOut(BaseModel):
    total_saved_resumes: int
    total_ats_analyses: int
    latest_ats_score: float | None = None
    average_ats_score: float | None = None
    recent_resumes: list[ResumeSummaryOut]
    recent_analyses: list[DashboardAnalysisPreview]
    score_trend: list[dict[str, Any]]
    recent_activity: list[ActivityLogOut]
