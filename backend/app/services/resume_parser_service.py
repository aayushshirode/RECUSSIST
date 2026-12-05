"""Structured resume text & section extractor for PDF (PyMuPDF) and DOCX (python-docx)."""

import io
import re
from dataclasses import dataclass

import fitz  # PyMuPDF
from docx import Document

EMAIL_REGEX = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_REGEX = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}")
LINKEDIN_REGEX = re.compile(r"(?:https?://)?(?:www\.)?linkedin\.com/in/[A-Za-z0-9_-]+/?", re.IGNORECASE)
GITHUB_REGEX = re.compile(r"(?:https?://)?(?:www\.)?github\.com/[A-Za-z0-9_-]+/?", re.IGNORECASE)
URL_REGEX = re.compile(r"https?://[^\s,;)]+", re.IGNORECASE)

SECTION_HEADING_MAP: list[tuple[str, str, tuple[str, ...]]] = [
    ("SUMMARY", "Professional Summary", ("summary", "profile", "objective", "career objective", "about me", "professional summary")),
    ("TECHNICAL_SKILLS", "Technical Skills", ("technical skills", "skills", "core competencies", "technologies", "tech stack", "tools & technologies")),
    ("SOFT_SKILLS", "Soft Skills", ("soft skills", "interpersonal skills", "strengths")),
    ("EXPERIENCE", "Work Experience", ("experience", "work experience", "professional experience", "employment history", "career history")),
    ("INTERNSHIPS", "Internships", ("internship", "internships", "industrial training", "training")),
    ("PROJECTS", "Projects", ("projects", "academic projects", "key projects", "personal projects")),
    ("EDUCATION", "Education", ("education", "academic background", "academic qualifications", "qualifications")),
    ("CERTIFICATIONS", "Certifications", ("certifications", "certificates", "licenses & certifications", "courses")),
    ("ACHIEVEMENTS", "Achievements", ("achievements", "awards", "honors", "accomplishments", "extracurricular")),
    ("LANGUAGES", "Languages", ("languages", "languages known")),
    ("ADDITIONAL", "Additional Information", ("additional information", "interests", "hobbies", "volunteer", "publications")),
]

KNOWN_SKILL_TOKENS = {
    "python", "java", "javascript", "typescript", "c", "c++", "c#", "go", "rust", "php", "ruby", "kotlin", "swift",
    "react", "reactjs", "next.js", "angular", "vue", "html", "css", "tailwind", "bootstrap", "node.js", "express",
    "fastapi", "django", "flask", "spring boot", "sql", "oracle", "pl/sql", "postgresql", "mysql", "mongodb", "redis",
    "docker", "kubernetes", "aws", "azure", "gcp", "git", "github", "linux", "ci/cd", "rest api", "graphql",
    "machine learning", "deep learning", "tensorflow", "pytorch", "pandas", "numpy", "scikit-learn", "nlp",
    "power bi", "tableau", "excel", "agile", "scrum", "jira", "figma", "autocad", "solidworks", "matlab",
    "pharmacology", "pharmaceutics", "clinical trials", "gmp", "hplc", "microbiology", "biotechnology",
    "financial modeling", "accounting", "tally", "sap", "digital marketing", "seo", "communication",
    "leadership", "problem solving", "teamwork", "time management", "critical thinking",
}


@dataclass
class ExtractedDocumentResult:
    raw_text: str
    page_count: int
    word_count: int
    bullet_count: int
    has_tables: bool
    has_multi_column_risk: bool
    fonts_used: list[str]
    sections: list[dict]


def _extract_pdf_details(raw_bytes: bytes) -> tuple[str, int, bool, list[str]]:
    pages_text: list[str] = []
    fonts: set[str] = set()
    multi_col = False

    with fitz.open(stream=raw_bytes, filetype="pdf") as doc:
        page_count = doc.page_count
        for page in doc:
            pages_text.append(page.get_text("text"))
            blocks = page.get_text("blocks")
            left_x = sum(1 for b in blocks if b[0] < page.rect.width * 0.35 and (b[2] - b[0]) < page.rect.width * 0.45)
            right_x = sum(1 for b in blocks if b[0] > page.rect.width * 0.48)
            if left_x >= 3 and right_x >= 3:
                multi_col = True
            for font in page.get_fonts():
                if len(font) >= 4 and font[3]:
                    fonts.add(str(font[3]).split("+")[-1])

    return "\n".join(pages_text).strip(), page_count, multi_col, sorted(fonts)


def _extract_docx_details(raw_bytes: bytes) -> tuple[str, int, bool, list[str]]:
    doc = Document(io.BytesIO(raw_bytes))
    lines: list[str] = []
    fonts: set[str] = set()

    for para in doc.paragraphs:
        txt = para.text.strip()
        if txt:
            lines.append(txt)
        for run in para.runs:
            if run.font and run.font.name:
                fonts.add(run.font.name)

    has_tables = len(doc.tables) > 0
    for table in doc.tables:
        for row in table.rows:
            row_cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if row_cells:
                lines.append(" | ".join(row_cells))

    full_text = "\n".join(lines).strip()
    approx_pages = max(1, (len(full_text.split()) // 420) + 1)
    return full_text, approx_pages, has_tables, sorted(fonts)


def _match_heading(line: str) -> tuple[str, str] | None:
    cleaned = re.sub(r"[:|\-–—•]+$", "", line.strip()).strip().lower()
    if not cleaned or len(cleaned) > 45 or len(cleaned.split()) > 5:
        return None
    for sec_type, sec_title, aliases in SECTION_HEADING_MAP:
        if cleaned in aliases:
            return sec_type, sec_title
    return None


def _split_bullets_or_lines(lines: list[str]) -> list[str]:
    items: list[str] = []
    for line in lines:
        stripped = re.sub(r"^[\s•\-\*▪◦]+", "", line).strip()
        if stripped:
            items.append(stripped)
    return items


def _parse_skills_list(lines: list[str]) -> list[str]:
    combined = ", ".join(lines)
    tokens = re.split(r"[,|•;/\n]+", combined)
    cleaned: list[str] = []
    seen: set[str] = set()
    for tok in tokens:
        val = tok.strip(" :-•*")
        if ":" in val and len(val.split(":")[0]) < 25:
            val = val.split(":", 1)[1].strip()
        if val and 1 < len(val) <= 50:
            key = val.lower()
            if key not in seen:
                seen.add(key)
                cleaned.append(val)
    return cleaned


def _parse_education_items(lines: list[str]) -> list[dict]:
    items: list[dict] = []
    year_pat = re.compile(r"\b(19\d{2}|20\d{2})\b")
    gpa_pat = re.compile(r"(?:CGPA|GPA|Percentage|Score)\s*[:\-]?\s*([0-9.]+%?)", re.IGNORECASE)

    current: dict | None = None
    for line in lines:
        clean = line.strip(" •-*")
        if not clean:
            continue
        if any(kw in clean.lower() for kw in ("b.tech", "b.e", "m.tech", "b.sc", "m.sc", "b.pharm", "m.pharm", "diploma", "bachelor", "master", "mba", "bba", "b.com", "mbbs", "hsc", "ssc", "12th", "10th", "high school")):
            if current:
                items.append(current)
            years = year_pat.findall(clean)
            gpa = gpa_pat.search(clean)
            current = {
                "degree": clean,
                "institution": "",
                "year": " - ".join(years) if years else "",
                "grade": gpa.group(1) if gpa else "",
            }
        elif current:
            if not current["institution"]:
                current["institution"] = clean
            years = year_pat.findall(clean)
            if years and not current["year"]:
                current["year"] = " - ".join(years)
            gpa = gpa_pat.search(clean)
            if gpa and not current["grade"]:
                current["grade"] = gpa.group(1)
        else:
            years = year_pat.findall(clean)
            current = {
                "degree": clean,
                "institution": "",
                "year": " - ".join(years) if years else "",
                "grade": "",
            }
    if current:
        items.append(current)
    return items


def _parse_role_entries(lines: list[str], is_internship: bool = False) -> list[dict]:
    entries: list[dict] = []
    date_pat = re.compile(r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|\d{4}).{0,25}(?:Present|Current|\d{4})", re.IGNORECASE)

    current: dict | None = None
    for raw in lines:
        stripped = raw.strip()
        if not stripped:
            continue
        is_bullet = stripped[0] in ("•", "-", "*", "▪", "◦")
        clean = stripped.lstrip("•-*▪◦ ").strip()

        if not is_bullet and (len(clean) < 110) and (
            "|" in clean or " - " in clean or " at " in clean.lower() or date_pat.search(clean)
        ):
            if current:
                entries.append(current)
            date_match = date_pat.search(clean)
            duration = date_match.group(0) if date_match else ""
            header_main = clean.replace(duration, "").strip(" |-–—")
            parts = [p.strip() for p in re.split(r"\s+\|\s+|\s+-\s+|\s+at\s+", header_main, maxsplit=1) if p.strip()]
            title = parts[0] if parts else header_main
            org = parts[1] if len(parts) > 1 else ""
            if is_internship:
                current = {"role": title, "organization": org, "duration": duration, "bullets": []}
            else:
                current = {"title": title, "company": org, "location": "", "duration": duration, "bullets": []}
        elif current is not None:
            current["bullets"].append(clean)
        else:
            if is_internship:
                current = {"role": clean, "organization": "", "duration": "", "bullets": []}
            else:
                current = {"title": clean, "company": "", "location": "", "duration": "", "bullets": []}

    if current:
        entries.append(current)
    return entries


def _parse_projects(lines: list[str]) -> list[dict]:
    projects: list[dict] = []
    current: dict | None = None
    for raw in lines:
        stripped = raw.strip()
        if not stripped:
            continue
        is_bullet = stripped[0] in ("•", "-", "*", "▪", "◦")
        clean = stripped.lstrip("•-*▪◦ ").strip()

        if not is_bullet and len(clean) < 100 and (current is None or len(current["bullets"]) > 0 or "|" in clean or ":" in clean):
            if current:
                projects.append(current)
            name_part, stack_part = (clean.split("|", 1) + [""])[:2]
            if not stack_part and ":" in clean and not clean.lower().startswith("http"):
                name_part, stack_part = clean.split(":", 1)
            stack = [s.strip() for s in re.split(r"[,/]", stack_part) if s.strip()] if stack_part else []
            current = {"name": name_part.strip(), "tech_stack": stack, "link": "", "bullets": []}
        elif current is not None:
            url_match = URL_REGEX.search(clean)
            if url_match and not current["link"]:
                current["link"] = url_match.group(0)
            current["bullets"].append(clean)
        else:
            current = {"name": clean, "tech_stack": [], "link": "", "bullets": []}

    if current:
        projects.append(current)
    return projects


def parse_resume_file(raw_bytes: bytes, file_type: str) -> ExtractedDocumentResult:
    """Extract raw text, formatting metrics, and normalized structured sections from PDF or DOCX."""
    if file_type == "PDF":
        raw_text, page_count, multi_col_risk, fonts_used = _extract_pdf_details(raw_bytes)
        has_tables = False
    else:
        raw_text, page_count, has_tables, fonts_used = _extract_docx_details(raw_bytes)
        multi_col_risk = False

    lines = [ln.rstrip() for ln in raw_text.splitlines()]
    non_empty = [ln.strip() for ln in lines if ln.strip()]

    # Contact & Header extraction from top ~12 lines and whole doc
    top_chunk = "\n".join(non_empty[:12])
    email_match = EMAIL_REGEX.search(raw_text)
    phone_match = PHONE_REGEX.search(raw_text)
    linkedin_match = LINKEDIN_REGEX.search(raw_text)
    github_match = GITHUB_REGEX.search(raw_text)

    candidate_name = ""
    for ln in non_empty[:5]:
        if "@" in ln or "http" in ln.lower() or PHONE_REGEX.search(ln):
            continue
        if _match_heading(ln):
            continue
        if 2 <= len(ln.split()) <= 5 and len(ln) <= 60:
            candidate_name = ln
            break

    personal_info = {
        "full_name": candidate_name,
        "email": email_match.group(0) if email_match else "",
        "phone": phone_match.group(0).strip() if phone_match else "",
        "linkedin": linkedin_match.group(0) if linkedin_match else "",
        "github": github_match.group(0) if github_match else "",
        "portfolio": "",
        "location": "",
        "target_role": "",
    }
    for url in URL_REGEX.findall(top_chunk):
        low = url.lower()
        if "linkedin.com" not in low and "github.com" not in low and not personal_info["portfolio"]:
            personal_info["portfolio"] = url

    # Segment remaining lines into sections by detected headings
    grouped: dict[str, tuple[str, list[str]]] = {}
    current_key: str | None = None

    for ln in non_empty:
        heading = _match_heading(ln)
        if heading:
            sec_type, sec_title = heading
            current_key = sec_type
            if sec_type not in grouped:
                grouped[sec_type] = (sec_title, [])
            continue
        if current_key:
            grouped[current_key][1].append(ln)

    sections: list[dict] = [
        {
            "section_type": "PERSONAL_INFO",
            "section_title": "Personal Information",
            "sort_order": 0,
            "is_visible": True,
            "structured_data": personal_info,
            "plain_text": " | ".join(
                v for v in [personal_info["full_name"], personal_info["email"], personal_info["phone"]] if v
            ),
        }
    ]

    order = 1
    for sec_type, (sec_title, sec_lines) in grouped.items():
        if not sec_lines:
            continue
        if sec_type == "SUMMARY":
            summary_text = " ".join(sec_lines)
            structured = {"text": summary_text}
            plain = summary_text
        elif sec_type in ("TECHNICAL_SKILLS", "SOFT_SKILLS"):
            skills = _parse_skills_list(sec_lines)
            structured = {"items": skills}
            plain = ", ".join(skills)
        elif sec_type == "EDUCATION":
            edu_items = _parse_education_items(sec_lines)
            structured = {"items": edu_items}
            plain = "\n".join(sec_lines)
        elif sec_type == "EXPERIENCE":
            exp_items = _parse_role_entries(sec_lines, is_internship=False)
            structured = {"items": exp_items}
            plain = "\n".join(sec_lines)
        elif sec_type == "INTERNSHIPS":
            intern_items = _parse_role_entries(sec_lines, is_internship=True)
            structured = {"items": intern_items}
            plain = "\n".join(sec_lines)
        elif sec_type == "PROJECTS":
            proj_items = _parse_projects(sec_lines)
            structured = {"items": proj_items}
            plain = "\n".join(sec_lines)
        elif sec_type == "CERTIFICATIONS":
            cert_items = [{"name": item, "issuer": "", "year": ""} for item in _split_bullets_or_lines(sec_lines)]
            structured = {"items": cert_items}
            plain = "\n".join(sec_lines)
        elif sec_type in ("ACHIEVEMENTS", "LANGUAGES"):
            list_items = _parse_skills_list(sec_lines) if sec_type == "LANGUAGES" else _split_bullets_or_lines(sec_lines)
            structured = {"items": list_items}
            plain = "\n".join(sec_lines)
        else:
            structured = {"text": "\n".join(sec_lines)}
            plain = "\n".join(sec_lines)

        sections.append(
            {
                "section_type": sec_type,
                "section_title": sec_title,
                "sort_order": order,
                "is_visible": True,
                "structured_data": structured,
                "plain_text": plain,
            }
        )
        order += 1

    # Fallback skill keyword extraction if no explicit Skills section header existed
    if "TECHNICAL_SKILLS" not in grouped and raw_text:
        lowered = raw_text.lower()
        detected = sorted(
            {tok for tok in KNOWN_SKILL_TOKENS if re.search(rf"(?<!\w){re.escape(tok)}(?!\w)", lowered)}
        )
        if detected:
            sections.append(
                {
                    "section_type": "TECHNICAL_SKILLS",
                    "section_title": "Technical Skills",
                    "sort_order": order,
                    "is_visible": True,
                    "structured_data": {"items": [s.title() if len(s) > 3 else s.upper() for s in detected]},
                    "plain_text": ", ".join(detected),
                }
            )

    bullet_count = sum(1 for ln in non_empty if ln[:1] in ("•", "-", "*", "▪", "◦"))
    word_count = len(raw_text.split())

    return ExtractedDocumentResult(
        raw_text=raw_text,
        page_count=page_count,
        word_count=word_count,
        bullet_count=bullet_count,
        has_tables=has_tables,
        has_multi_column_risk=multi_col_risk,
        fonts_used=fonts_used,
        sections=sections,
    )
