"""Pydantic schemas for Public Site Config, Support Tickets, and Feedback Ratings."""

from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class SiteConfigOut(BaseModel):
    brand_name: str = "RECUSSIST"
    tagline: str = "Build Smarter. Score Higher. Get Hired."
    owner_name: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    copyright_text: str = "© 2026 RECUSSIST. All Rights Reserved."


class SupportTicketCreatePayload(BaseModel):
    subject: str = Field(..., min_length=3, max_length=200)
    message: str = Field(..., min_length=10, max_length=5000)

    @field_validator("subject", "message")
    @classmethod
    def clean_str(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned


class SupportTicketOut(BaseModel):
    id: int
    subject: str
    message: str
    status: str
    admin_notes: str | None = None
    created_at: datetime
    updated_at: datetime


class FeedbackCreatePayload(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    review_text: str | None = Field(default=None, max_length=2000)

    @field_validator("review_text")
    @classmethod
    def clean_review(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned if cleaned else None


class FeedbackMineOut(BaseModel):
    id: int
    rating: int
    review_text: str | None = None
    is_approved: bool
    created_at: datetime
    updated_at: datetime


class PublicReviewItem(BaseModel):
    id: int
    reviewer_name: str
    profession: str | None = None
    rating: int
    review_text: str | None = None
    created_at: datetime


class PublicReviewsSummaryOut(BaseModel):
    average_rating: float
    total_reviews: int
    reviews: list[PublicReviewItem]
