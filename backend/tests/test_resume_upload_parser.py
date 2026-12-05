"""Phase 2 Integration & Security Tests: Profile, Settings, Resume Upload, Validation, Parser."""

import io

from docx import Document
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from tests.conftest import register_and_login_test_user


def build_sample_pdf_bytes(lines: list[str]) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    y = 780
    for line in lines:
        c.drawString(50, y, line)
        y -= 18
    c.showPage()
    c.save()
    return buf.getvalue()


def build_sample_docx_bytes(lines: list[str]) -> bytes:
    buf = io.BytesIO()
    doc = Document()
    for line in lines:
        doc.add_paragraph(line)
    doc.save(buf)
    return buf.getvalue()


SAMPLE_RESUME_LINES = [
    "Aarav Sharma",
    "aarav.sharma@example.com | +91 9876543210 | linkedin.com/in/aaravsharma | github.com/aaravsharma",
    "PROFESSIONAL SUMMARY",
    "Computer Engineering final-year student with strong Python, FastAPI, React, and Oracle SQL skills.",
    "TECHNICAL SKILLS",
    "Python, FastAPI, React, TypeScript, Oracle SQL, SQLAlchemy, Docker, Git",
    "EDUCATION",
    "Diploma in Computer Engineering, Government Polytechnic Pune (2023 - 2026) CGPA: 9.2",
    "PROJECTS",
    "RECUSSIST | Python, FastAPI, React, Oracle",
    "- Built deterministic ATS analyzer and PDF generation pipeline serving 100+ test documents.",
    "- Reduced manual resume screening time by 45% through structured section parsing.",
    "EXPERIENCE",
    "Software Engineering Intern - TechNova Labs | Jan 2026 - Present",
    "- Developed REST APIs in FastAPI with Oracle Database integration.",
    "CERTIFICATIONS",
    "- Oracle Certified Foundations Associate",
]


def test_pdf_upload_extraction_duplicate_check_and_section_correction(client, cleanup_registry):
    user = register_and_login_test_user(client, cleanup_registry)
    pdf_bytes = build_sample_pdf_bytes(SAMPLE_RESUME_LINES)

    # Upload valid PDF
    up = client.post(
        "/api/v1/resumes/upload",
        headers=user["headers"],
        files={"file": ("Aarav_Resume.pdf", pdf_bytes, "application/pdf")},
        data={"title": "Aarav Software Resume"},
    )
    assert up.status_code == 201, up.text
    resume = up.json()
    assert resume["category"] == "ORIGINAL_UPLOAD"
    assert resume["current_version_no"] == 1
    section_types = {s["section_type"] for s in resume["sections"]}
    assert "PERSONAL_INFO" in section_types
    assert "TECHNICAL_SKILLS" in section_types
    assert "PROJECTS" in section_types

    # Duplicate upload blocked by SHA-256 hash unless allow_duplicate=true
    dup = client.post(
        "/api/v1/resumes/upload",
        headers=user["headers"],
        files={"file": ("Copy.pdf", pdf_bytes, "application/pdf")},
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "DUPLICATE_RESUME"

    # Correct extracted sections -> creates immutable v2 (does not overwrite v1)
    updated_sections = resume["sections"]
    for sec in updated_sections:
        if sec["section_type"] == "SUMMARY":
            sec["structured_data"]["text"] = "Updated summary verified by user."
            sec["plain_text"] = "Updated summary verified by user."

    corr = client.put(
        f"/api/v1/resumes/{resume['id']}/extracted-sections",
        headers=user["headers"],
        json={"sections": updated_sections, "change_summary": "Corrected summary"},
    )
    assert corr.status_code == 200, corr.text
    assert corr.json()["current_version_no"] == 2
    assert len(corr.json()["versions"]) == 2

    # Download original v1 PDF works
    dl = client.get(
        f"/api/v1/resumes/{resume['id']}/download?version_no=1",
        headers=user["headers"],
    )
    assert dl.status_code == 200
    assert dl.content.startswith(b"%PDF-")


def test_docx_upload_and_malicious_file_rejection(client, cleanup_registry):
    user = register_and_login_test_user(client, cleanup_registry)

    # Disguised executable renamed to .pdf must be rejected by magic-byte inspection
    fake_pdf = client.post(
        "/api/v1/resumes/upload",
        headers=user["headers"],
        files={"file": ("malware.pdf", b"MZ\x90\x00ThisIsAnExeNotAPdf", "application/pdf")},
    )
    assert fake_pdf.status_code == 400
    assert fake_pdf.json()["error"]["code"] == "INVALID_FILE_SIGNATURE"

    # Unsupported extension rejected
    bad_ext = client.post(
        "/api/v1/resumes/upload",
        headers=user["headers"],
        files={"file": ("notes.txt", b"Plain text resume", "text/plain")},
    )
    assert bad_ext.status_code == 400

    # Valid DOCX parses cleanly
    docx_bytes = build_sample_docx_bytes(SAMPLE_RESUME_LINES)
    up_docx = client.post(
        "/api/v1/resumes/upload",
        headers=user["headers"],
        files={
            "file": (
                "Aarav_Resume.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert up_docx.status_code == 201, up_docx.text
    data = up_docx.json()
    assert data["file_type"] == "DOCX"
    assert any(s["section_type"] == "EDUCATION" for s in data["sections"])


def test_profile_update_dashboard_overview_and_settings(client, cleanup_registry):
    user = register_and_login_test_user(client, cleanup_registry)

    # Update profile
    prof = client.put(
        "/api/v1/users/profile",
        headers=user["headers"],
        json={
            "full_name": "Aarav S. Sharma",
            "date_of_birth": "2002-05-14",
            "occupation": "Fresher",
            "profession": "Engineering",
            "specialization": "Computer Science and Engineering",
            "target_role": "Backend Python Developer",
            "location": "Pune, India",
            "github_url": "https://github.com/aaravsharma",
        },
    )
    assert prof.status_code == 200
    assert prof.json()["full_name"] == "Aarav S. Sharma"
    assert prof.json()["profile"]["target_role"] == "Backend Python Developer"

    # Upload valid PNG avatar
    png_header = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    av = client.post(
        "/api/v1/users/avatar",
        headers=user["headers"],
        files={"file": ("me.png", png_header, "image/png")},
    )
    assert av.status_code == 200
    assert av.json()["profile"]["avatar_url"] is not None

    # Dashboard reflects live resume count & activity
    pdf_bytes = build_sample_pdf_bytes(SAMPLE_RESUME_LINES)
    client.post(
        "/api/v1/resumes/upload",
        headers=user["headers"],
        files={"file": ("DashTest.pdf", pdf_bytes, "application/pdf")},
    )
    dash = client.get("/api/v1/dashboard/overview", headers=user["headers"])
    assert dash.status_code == 200
    assert dash.json()["total_saved_resumes"] == 1
    assert len(dash.json()["recent_resumes"]) == 1
    assert len(dash.json()["recent_activity"]) >= 2

    # Settings export & 2FA toggle
    twofa = client.post(
        "/api/v1/settings/toggle-2fa",
        headers=user["headers"],
        json={"enabled": True},
    )
    assert twofa.status_code == 200
    assert twofa.json()["two_factor_enabled"] is True

    exp = client.get("/api/v1/settings/export", headers=user["headers"])
    assert exp.status_code == 200
    assert len(exp.json()["resumes"]) == 1
