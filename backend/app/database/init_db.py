"""Database template seeding and schema verification helpers."""

import json

from sqlalchemy.orm import Session

from app.models.resume import ResumeTemplate

DEFAULT_TEMPLATES = [
    {
        "template_key": "modern-professional",
        "name": "Modern Professional",
        "description": (
            "Two-column executive layout with navy accent header, sidebar skills & education, "
            "and high-impact experience main column."
        ),
        "category_tag": "Corporate & Business",
        "layout_config_json": json.dumps(
            {
                "layout": "two-column",
                "accent": "#1E3A8A",
                "pageSize": "A4",
                "fontFamily": "Helvetica",
                "sidebarWidth": "32%",
            }
        ),
    },
    {
        "template_key": "minimal-ats",
        "name": "Minimal ATS-Friendly",
        "description": (
            "Single-column, ultra-clean chronological layout optimized for maximum applicant "
            "tracking system parse accuracy."
        ),
        "category_tag": "High ATS Compatibility",
        "layout_config_json": json.dumps(
            {
                "layout": "single-column",
                "accent": "#0F172A",
                "pageSize": "A4",
                "fontFamily": "Helvetica",
                "rules": "thin",
            }
        ),
    },
    {
        "template_key": "technical-engineer",
        "name": "Technical / Software Engineer",
        "description": (
            "Developer-focused grid featuring categorized tech stacks, project architecture "
            "highlights, and engineering links."
        ),
        "category_tag": "Engineering & Tech",
        "layout_config_json": json.dumps(
            {
                "layout": "technical-grid",
                "accent": "#2563EB",
                "pageSize": "A4",
                "fontFamily": "Helvetica",
                "codeAccent": "Courier",
            }
        ),
    },
    {
        "template_key": "academic-fresher",
        "name": "Academic / Fresher",
        "description": (
            "Centered scholarly layout prioritizing academic credentials, CGPA, coursework, "
            "internships, and capstone projects."
        ),
        "category_tag": "Students & Graduates",
        "layout_config_json": json.dumps(
            {
                "layout": "academic-centered",
                "accent": "#1E3A8A",
                "pageSize": "A4",
                "fontFamily": "Times-Roman",
                "educationFirst": True,
            }
        ),
    },
]


def seed_default_templates(db: Session) -> None:
    """Ensure the 4 built-in resume templates exist in Oracle RESUME_TEMPLATES."""
    for tpl in DEFAULT_TEMPLATES:
        existing = (
            db.query(ResumeTemplate)
            .filter(ResumeTemplate.template_key == tpl["template_key"])
            .first()
        )
        if existing:
            existing.name = tpl["name"]
            existing.description = tpl["description"]
            existing.category_tag = tpl["category_tag"]
            existing.layout_config_json = tpl["layout_config_json"]
            existing.is_active = True
        else:
            db.add(ResumeTemplate(**tpl, is_active=True))
    db.commit()
