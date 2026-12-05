"""Job Description, ATS Analysis, and ATS Category Score Oracle ORM models."""

from datetime import datetime

from sqlalchemy import (
    BigInteger,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, utc_now_naive


class JobDescription(Base):
    __tablename__ = "job_descriptions"
    __table_args__ = (Index("idx_jds_user_id", "user_id"),)

    id: Mapped[int] = mapped_column(BigInteger, Identity(start=1), primary_key=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    job_title: Mapped[str] = mapped_column(String(200), nullable=False)
    company_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description_text: Mapped[str] = mapped_column(Text, nullable=False)
    required_skills_json: Mapped[str] = mapped_column(Text, nullable=False)
    preferred_skills_json: Mapped[str] = mapped_column(Text, nullable=False)
    experience_requirement: Mapped[str | None] = mapped_column(String(150), nullable=True)
    education_requirement: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now_naive, nullable=False)


class AtsAnalysis(Base):
    __tablename__ = "ats_analysis"
    __table_args__ = (
        Index("idx_ats_user_created", "user_id", "created_at"),
        Index("idx_ats_resume_id", "resume_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(start=1), primary_key=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    resume_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False
    )
    resume_version_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("resume_versions.id", ondelete="CASCADE"), nullable=False
    )
    job_description_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("job_descriptions.id", ondelete="SET NULL"), nullable=True
    )
    overall_score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    job_match_percentage: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    scoring_weights_json: Mapped[str] = mapped_column(Text, nullable=False)
    matched_keywords_json: Mapped[str] = mapped_column(Text, nullable=False)
    missing_keywords_json: Mapped[str] = mapped_column(Text, nullable=False)
    missing_sections_json: Mapped[str] = mapped_column(Text, nullable=False)
    formatting_issues_json: Mapped[str] = mapped_column(Text, nullable=False)
    positive_observations_json: Mapped[str] = mapped_column(Text, nullable=False)
    recommendations_json: Mapped[str] = mapped_column(Text, nullable=False)
    ai_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    ai_recommendations_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    ai_model_used: Mapped[str | None] = mapped_column(String(120), nullable=True)
    ai_status: Mapped[str] = mapped_column(String(24), default="UNAVAILABLE", nullable=False)
    disclaimer_text: Mapped[str] = mapped_column(String(500), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now_naive, nullable=False)

    categories: Mapped[list["AtsCategoryScore"]] = relationship(
        back_populates="analysis", cascade="all, delete-orphan"
    )
    job_description: Mapped["JobDescription | None"] = relationship()


class AtsCategoryScore(Base):
    __tablename__ = "ats_category_scores"
    __table_args__ = (Index("idx_cat_ats_id", "ats_analysis_id"),)

    id: Mapped[int] = mapped_column(BigInteger, Identity(start=1), primary_key=True)
    ats_analysis_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("ats_analysis.id", ondelete="CASCADE"), nullable=False
    )
    category_key: Mapped[str] = mapped_column(String(60), nullable=False)
    category_name: Mapped[str] = mapped_column(String(120), nullable=False)
    max_score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    earned_score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    percentage: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    findings_summary: Mapped[str | None] = mapped_column(Text, nullable=True)

    analysis: Mapped["AtsAnalysis"] = relationship(back_populates="categories")
