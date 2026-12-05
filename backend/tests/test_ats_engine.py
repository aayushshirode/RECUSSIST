"""Phase 3 Tests: Deterministic ATS Engine, JD Matcher, PII Redaction, and AI Fallback."""

from app.services.ai_service import redact_pii_for_ai
from tests.conftest import register_and_login_test_user
from tests.test_resume_upload_parser import SAMPLE_RESUME_LINES, build_sample_pdf_bytes


def test_deterministic_ats_scoring_and_jd_matcher(client, cleanup_registry):
    user = register_and_login_test_user(client, cleanup_registry)
    pdf_bytes = build_sample_pdf_bytes(SAMPLE_RESUME_LINES)

    up = client.post(
        "/api/v1/resumes/upload",
        headers=user["headers"],
        files={"file": ("Aarav_ATS.pdf", pdf_bytes, "application/pdf")},
        data={"title": "ATS Test Resume"},
    )
    assert up.status_code == 201
    resume_id = up.json()["id"]

    # 1. General ATS analysis without JD
    r_general = client.post(
        "/api/v1/ats/analyze",
        headers=user["headers"],
        json={"resume_id": resume_id, "include_ai_feedback": True},
    )
    assert r_general.status_code == 201, r_general.text
    general_data = r_general.json()
    assert 0 <= general_data["overall_score"] <= 100
    assert len(general_data["categories"]) == 6
    assert sum(c["max_score"] for c in general_data["categories"]) == 100
    assert "estimated ATS compatibility" in general_data["disclaimer_text"]
    assert general_data["job_match_percentage"] is None

    # 2. Job Description Matcher analysis (strong match vs missing keywords)
    jd_text = """
    Required Skills: Python, FastAPI, React, TypeScript, Oracle, Docker, Kubernetes, Redis.
    Preferred Skills: CI/CD, Git, AWS.
    Requirements: 0-2 years of experience. Bachelor or Diploma in Computer Engineering.
    """
    r_jd = client.post(
        "/api/v1/ats/analyze",
        headers=user["headers"],
        json={
            "resume_id": resume_id,
            "job_title": "Junior Backend Engineer",
            "company_name": "CloudScale Systems",
            "job_description_text": jd_text,
            "include_ai_feedback": True,
        },
    )
    assert r_jd.status_code == 201, r_jd.text
    jd_data = r_jd.json()
    assert jd_data["job_match_percentage"] is not None
    assert "python" in [k.lower() for k in jd_data["matched_keywords"]]
    assert "kubernetes" in [k.lower() for k in jd_data["missing_keywords"]]
    assert jd_data["job_match"]["job_title"] == "Junior Backend Engineer"

    # 3. Reports remain persisted in Oracle DB and retrievable
    reports = client.get("/api/v1/ats/reports", headers=user["headers"])
    assert reports.status_code == 200
    assert len(reports.json()) == 2

    # 4. Deterministic repeatability: same resume + same JD gives identical overall_score
    r_repeat = client.post(
        "/api/v1/ats/analyze",
        headers=user["headers"],
        json={
            "resume_id": resume_id,
            "job_title": "Junior Backend Engineer",
            "company_name": "CloudScale Systems",
            "job_description_text": jd_text,
            "include_ai_feedback": False,
        },
    )
    assert r_repeat.status_code == 201
    assert r_repeat.json()["overall_score"] == jd_data["overall_score"]


def test_pii_redaction_and_ai_graceful_fallback(client, cleanup_registry):
    raw = "Aarav Sharma | aarav.sharma@example.com | +91 9876543210 | https://linkedin.com/in/aaravsharma"
    redacted = redact_pii_for_ai(raw, full_name="Aarav Sharma")
    assert "aarav.sharma@example.com" not in redacted
    assert "9876543210" not in redacted
    assert "Aarav Sharma" not in redacted
    assert "[EMAIL_REDACTED]" in redacted

    user = register_and_login_test_user(client, cleanup_registry)
    st = client.get("/api/v1/ai/status", headers=user["headers"])
    assert st.status_code == 200

    # AI assist responds gracefully even when OPENROUTER_API_KEY is unset
    assist = client.post(
        "/api/v1/ai/assist",
        headers=user["headers"],
        json={
            "task": "improve_bullet",
            "input_text": "Worked on Python APIs for resume checker.",
            "target_role": "Backend Developer",
            "context_skills": ["Python", "FastAPI"],
        },
    )
    assert assist.status_code == 200
    assert assist.json()["requires_user_review"] is True
    assert assist.json()["suggested_text"]
