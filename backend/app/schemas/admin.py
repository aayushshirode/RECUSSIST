"""Pydantic schemas for Administrator metadata-only management (strictly zero private content)."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.auth import OCCUPATION_OPTIONS, PROFESSION_OPTIONS


class AdminOverviewStatsOut(BaseModel):
    total_users: int
    active_users: int
    suspended_users: int
    verified_users: int
    total_resumes_count: int
    total_analyses_count: int
    total_support_tickets: int
    open_support_tickets: int
    total_reviews: int
    average_rating: float


class AdminCustomerMetadataOut(BaseModel):
    id: int
    full_name: str
    email: str
    mobile_number: str
    role: str
    is_active: bool
    is_mobile_verified: bool
    two_factor_enabled: bool
    must_change_password: bool
    suspended_at: datetime | None = None
    suspended_reason: str | None = None
    occupation: str | None = None
    profession: str | None = None
    specialization: str | None = None
    resume_count: int
    analysis_count: int
    last_login_at: datetime | None = None
    created_at: datetime


class AdminEditUserMetadataPayload(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    occupation: str = Field(..., min_length=2, max_length=80)
    profession: str = Field(..., min_length=2, max_length=80)
    specialization: str = Field(..., min_length=2, max_length=150)

    @field_validator("occupation")
    @classmethod
    def check_occ(cls, v: str) -> str:
        if v not in OCCUPATION_OPTIONS:
            raise ValueError("Invalid occupation.")
        return v

    @field_validator("profession")
    @classmethod
    def check_prof(cls, v: str) -> str:
        if v not in PROFESSION_OPTIONS:
            raise ValueError("Invalid profession.")
        return v


class AdminSuspendPayload(BaseModel):
    reason: str = Field(..., min_length=4, max_length=500)


class AdminTicketItemOut(BaseModel):
    id: int
    user_id: int
    user_name: str
    user_email: str
    subject: str
    message: str
    status: str
    admin_notes: str | None = None
    created_at: datetime
    updated_at: datetime


class AdminTicketUpdatePayload(BaseModel):
    status: Literal["OPEN", "IN_REVIEW", "RESOLVED"]
    admin_notes: str | None = Field(default=None, max_length=1000)


class AdminFeedbackItemOut(BaseModel):
    id: int
    user_id: int
    user_name: str
    user_email: str
    profession: str | None = None
    rating: int
    review_text: str | None = None
    is_approved: bool
    created_at: datetime


class AdminFeedbackApprovalPayload(BaseModel):
    is_approved: bool
