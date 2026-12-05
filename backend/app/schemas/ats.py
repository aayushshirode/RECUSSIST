"""Pydantic schemas for ATS Analysis, Job Description Matching, and AI Content Assistant."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class RunAtsAnalysisPayload(BaseModel):
    resume_id: int = Field(..., ge=1)
    version_no: int | None = Field(default=None, ge=1)
    job_title: str | None = Field(default=None, max_length=200)
    company_name: str | None = Field(default=None, max_length=200)
    job_description_text: str | None = Field(default=None, max_length=25000)
    include_ai_feedback: bool = True

    @field_validator("job_title", "company_name", "job_description_text")
    @classmethod
    def clean_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned if cleaned else None


class AtsCategoryScoreOut(BaseModel):
    category_key: str
    category_name: str
    max_score: float
    earned_score: float
    percentage: float
    findings_summary: str | None = None


class JobMatchSummaryOut(BaseModel):
    job_title: str
    company_name: str | None = None
    match_percentage: float
    required_skills: list[str]
    preferred_skills: list[str]
    matched_skills: list[str]
    missing_skills: list[str]
    experience_requirement: str | None = None
    education_requirement: str | None = None


class AtsAnalysisOut(BaseModel):
    id: int
    resume_id: int
    resume_title: str
    resume_version_id: int
    version_no: int
    job_description_id: int | None = None
    job_title: str | None = None
    company_name: str | None = None
    overall_score: float
    job_match_percentage: float | None = None
    scoring_weights: dict[str, int]
    matched_keywords: list[str]
    missing_keywords: list[str]
    missing_sections: list[str]
    formatting_issues: list[str]
    positive_observations: list[str]
    recommendations: list[str]
    ai_summary: str | None = None
    ai_recommendations: list[str] = Field(default_factory=list)
    ai_model_used: str | None = None
    ai_status: str
    disclaimer_text: str
    categories: list[AtsCategoryScoreOut]
    job_match: JobMatchSummaryOut | None = None
    created_at: datetime


class AiAssistRequestPayload(BaseModel):
    task: Literal[
        "generate_summary",
        "improve_bullet",
        "fix_grammar",
        "suggest_action_verbs",
        "enhance_project",
        "rewrite_experience",
        "recommend_skills",
    ]
    input_text: str = Field(..., min_length=3, max_length=6000)
    target_role: str | None = Field(default=None, max_length=150)
    context_skills: list[str] = Field(default_factory=list)


class AiAssistResponse(BaseModel):
    available: bool
    task: str
    suggested_text: str
    suggestions_list: list[str] = Field(default_factory=list)
    explanation: str
    model_used: str | None = None
    requires_user_review: bool = True
    notice: str
