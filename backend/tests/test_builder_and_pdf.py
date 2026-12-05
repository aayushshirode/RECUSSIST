"""Phase 4 Tests: Resume Builder, 4 Templates, Update Existing Preserving Original, and A4 PDF Export."""

import fitz

from tests.conftest import register_and_login_test_user
from tests.test_resume_upload_parser import SAMPLE_RESUME_LINES, build_sample_pdf_bytes


def _sample_builder_sections() -> list[dict]:
    return [
        {
            "section_type": "PERSONAL_INFO",
            "section_title": "Personal Information",
            "sort_order": 0,
            "is_visible": True,
            "structured_data": {
                "full_name": "Aarav Sharma",
                "target_role": "Full-Stack Software Engineer",
                "email": "aarav@example.com",
                "phone": "+91 9876543210",
                "location": "Pune, India",
                "linkedin": "https://linkedin.com/in/aaravsharma",
                "github": "https://github.com/aaravsharma",
            },
        },
        {
            "section_type": "SUMMARY",
            "section_title": "Professional Summary",
            "sort_order": 1,
            "is_visible": True,
            "structured_data": {
                "text": "Software developer skilled in Python, FastAPI, React, TypeScript, and Oracle Database."
            },
        },
        {
            "section_type": "TECHNICAL_SKILLS",
            "section_title": "Technical Skills",
            "sort_order": 2,
            "is_visible": True,
            "structured_data": {"items": ["Python", "FastAPI", "React", "TypeScript", "Oracle SQL", "Docker"]},
        },
        {
            "section_type": "PROJECTS",
            "section_title": "Projects",
            "sort_order": 3,
            "is_visible": True,
            "structured_data": {
                "items": [
                    {
                        "name": "RECUSSIST Career Platform",
                        "tech_stack": ["FastAPI", "React", "Oracle 21c"],
                        "link": "https://github.com/aaravsharma/recussist",
                        "bullets": [
                            "Built deterministic ATS evaluation engine with 6 weighted categories.",
                            "Implemented ReportLab A4 PDF export across 4 distinct resume templates.",
                        ],
                    }
                ]
            },
        },
        {
            "section_type": "EDUCATION",
            "section_title": "Education",
            "sort_order": 4,
            "is_visible": True,
            "structured_data": {
                "items": [
                    {
                        "degree": "Diploma in Computer Engineering",
                        "institution": "Government Polytechnic",
                        "year": "2023 - 2026",
                        "grade": "9.3 CGPA",
                    }
                ]
            },
        },
    ]


def test_list_templates_create_resume_and_render_all_four_a4_templates(client, cleanup_registry):
    user = register_and_login_test_user(client, cleanup_registry)

    tpl_resp = client.get("/api/v1/builder/templates", headers=user["headers"])
    assert tpl_resp.status_code == 200
    templates = tpl_resp.json()
    keys = {t["template_key"] for t in templates}
    assert keys == {"modern-professional", "minimal-ats", "technical-engineer", "academic-fresher"}

    sections = _sample_builder_sections()

    # Create resume with Modern Professional
    create_resp = client.post(
        "/api/v1/builder/resumes",
        headers=user["headers"],
        json={
            "title": "Aarav Master Resume",
            "template_key": "modern-professional",
            "sections": sections,
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    created = create_resp.json()
    assert created["category"] == "CREATED_NEW"
    assert created["current_version_no"] == 1

    # Verify exported PDF is valid A4 with selectable text
    dl = client.get(f"/api/v1/resumes/{created['id']}/download", headers=user["headers"])
    assert dl.status_code == 200
    with fitz.open(stream=dl.content, filetype="pdf") as pdf:
        assert pdf.page_count >= 1
        rect = pdf[0].rect
        assert 590 <= rect.width <= 600  # A4 width ~595.27pt
        assert 838 <= rect.height <= 845  # A4 height ~841.89pt
        text = pdf[0].get_text()
        assert "Aarav Sharma" in text
        assert "RECUSSIST Career Platform" in text

    # Preview-PDF works for all 4 templates cleanly
    for key in keys:
        prev = client.post(
            "/api/v1/builder/preview-pdf",
            headers=user["headers"],
            json={"title": "Preview", "template_key": key, "sections": sections},
        )
        assert prev.status_code == 200
        assert prev.content.startswith(b"%PDF-")


def test_update_uploaded_resume_never_overwrites_original(client, cleanup_registry):
    user = register_and_login_test_user(client, cleanup_registry)
    pdf_bytes = build_sample_pdf_bytes(SAMPLE_RESUME_LINES)

    up = client.post(
        "/api/v1/resumes/upload",
        headers=user["headers"],
        files={"file": ("Original_CV.pdf", pdf_bytes, "application/pdf")},
        data={"title": "Original CV"},
    )
    assert up.status_code == 201
    orig = up.json()

    # Save an updated copy from the original upload
    upd = client.put(
        f"/api/v1/builder/resumes/{orig['id']}",
        headers=user["headers"],
        json={
            "title": "Original CV - Tailored",
            "template_key": "technical-engineer",
            "sections": _sample_builder_sections(),
            "change_summary": "Tailored for Backend role",
            "save_mode": "new_updated_copy",
        },
    )
    assert upd.status_code == 200, upd.text
    updated = upd.json()
    assert updated["id"] != orig["id"]
    assert updated["category"] == "UPDATED_RESUME"
    assert updated["parent_resume_id"] == orig["id"]

    # Original upload remains untouched at v1
    orig_check = client.get(f"/api/v1/resumes/{orig['id']}", headers=user["headers"])
    assert orig_check.status_code == 200
    assert orig_check.json()["category"] == "ORIGINAL_UPLOAD"
    assert orig_check.json()["current_version_no"] == 1
