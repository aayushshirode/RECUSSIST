"""Deterministic, explainable 100-point ATS Compatibility Engine & Job Description Matcher."""

import json
import re
from collections import Counter

from fastapi import status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import RecussistException
from app.core.text_utils import truncate_utf8_bytes
from app.models.ats import AtsAnalysis, AtsCategoryScore, JobDescription
from app.models.resume import ResumeVersion
from app.models.user import User
from app.schemas.ats import (
    AtsAnalysisOut,
    AtsCategoryScoreOut,
    JobMatchSummaryOut,
    RunAtsAnalysisPayload,
)
from app.security.file_validation import resolve_safe_storage_path
from app.services.activity_log_service import log_activity
from app.services.ai_service import generate_ats_feedback, redact_pii_for_ai
from app.services.resume_parser_service import (
    EMAIL_REGEX,
    KNOWN_SKILL_TOKENS,
    PHONE_REGEX,
    parse_resume_file,
)
from app.services.resume_upload_service import get_owned_resume_or_404

ATS_DISCLAIMER = (
    "This score is an estimated ATS compatibility assessment computed using Recussist's transparent "
    "scoring rules, not a guaranteed score from every employer's proprietary applicant tracking system."
)

STRONG_ACTION_VERBS = {
    "achieved", "architected", "automated", "built", "collaborated", "configured", "created",
    "decreased", "delivered", "deployed", "designed", "developed", "engineered", "enhanced",
    "established", "evaluated", "executed", "implemented", "improved", "increased", "integrated",
    "launched", "led", "managed", "migrated", "modeled", "optimized", "orchestrated", "performed",
    "reduced", "refactored", "researched", "resolved", "scaled", "secured", "streamlined",
    "tested", "trained", "validated", "verified",
}

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "will", "have", "has",
    "you", "your", "our", "we", "can", "must", "should", "into", "using", "work", "team",
    "role", "position", "job", "company", "looking", "candidate", "skills", "experience",
    "knowledge", "ability", "strong", "good", "excellent", "years", "year", "degree",
    "required", "preferred", "responsibilities", "requirements", "qualifications", "including",
    "such", "other", "well", "who", "all", "about", "more", "than", "their", "they", "been",
}


def _extract_jd_requirements(jd_text: str) -> dict:
    lower = jd_text.lower()
    found_skills = sorted(
        {tok for tok in KNOWN_SKILL_TOKENS if re.search(rf"(?<!\w){re.escape(tok)}(?!\w)", lower)}
    )

    # Also capture capitalized technical/domain terms and hyphenated tokens appearing >= 1 time
    extra_terms = re.findall(r"\b(?:[A-Z][A-Za-z0-9+#.-]{1,20}|[a-z0-9]+/[a-z0-9]+)\b", jd_text)
    freq = Counter(
        term.strip(".,:;()")
        for term in extra_terms
        if len(term) > 1 and term.lower() not in STOPWORDS
    )

    # Split lines into required vs preferred buckets when headers/cues exist
    required_skills: list[str] = []
    preferred_skills: list[str] = []
    in_preferred = False
    for line in jd_text.splitlines():
        l_low = line.lower()
        if any(marker in l_low for marker in ("preferred", "nice to have", "bonus", "good to have", "plus")):
            in_preferred = True
        elif any(marker in l_low for marker in ("required", "must have", "mandatory", "minimum qualification", "responsibilities")):
            in_preferred = False

        for skill in found_skills:
            if re.search(rf"(?<!\w){re.escape(skill)}(?!\w)", l_low):
                target = preferred_skills if in_preferred else required_skills
                if skill not in target:
                    target.append(skill)

    # Ensure every found skill belongs to at least one list
    for skill in found_skills:
        if skill not in required_skills and skill not in preferred_skills:
            required_skills.append(skill)

    # Supplement with top capitalized domain keywords if known taxonomy was small
    for term, _ in freq.most_common(12):
        norm = term.lower()
        if norm not in required_skills and norm not in preferred_skills and norm not in STOPWORDS:
            if len(required_skills) < 12:
                required_skills.append(term)

    exp_match = re.search(r"(\d+\s*(?:\+|\-\s*\d+)?\s*(?:years?|yrs?)(?:\s+of)?\s*(?:experience)?)", jd_text, re.IGNORECASE)
    edu_match = re.search(r"((?:Bachelor|Master|B\.Tech|B\.E\.?|M\.Tech|Diploma|B\.Sc|M\.Sc|B\.Pharm|M\.Pharm|MBA|PhD)[^\n.;]{0,80})", jd_text, re.IGNORECASE)

    return {
        "required_skills": required_skills[:20],
        "preferred_skills": preferred_skills[:12],
        "experience_requirement": exp_match.group(1).strip() if exp_match else None,
        "education_requirement": edu_match.group(1).strip() if edu_match else None,
    }


def _collect_resume_context(version: ResumeVersion) -> dict:
    """Gather normalized section map + raw text + physical layout diagnostics."""
    section_map: dict[str, dict] = {}
    text_chunks: list[str] = []

    for sec in sorted(version.sections, key=lambda s: s.sort_order):
        data = json.loads(sec.structured_data_json or "{}")
        section_map[sec.section_type] = {
            "title": sec.section_title,
            "data": data,
            "plain_text": sec.plain_text or "",
            "visible": sec.is_visible,
        }
        if sec.plain_text:
            text_chunks.append(sec.plain_text)

    raw_text = (version.raw_extracted_text or "").strip() or "\n".join(text_chunks)
    page_count = 1
    has_tables = False
    multi_col = False

    try:
        file_path = resolve_safe_storage_path(version.storage_path)
        if file_path.exists():
            parsed = parse_resume_file(file_path.read_bytes(), version.file_type)
            page_count = parsed.page_count
            has_tables = parsed.has_tables
            multi_col = parsed.has_multi_column_risk
            if not raw_text:
                raw_text = parsed.raw_text
    except Exception:
        pass

    return {
        "section_map": section_map,
        "raw_text": raw_text,
        "page_count": page_count,
        "has_tables": has_tables,
        "multi_col": multi_col,
    }


def run_ats_analysis(
    db: Session,
    *,
    user: User,
    payload: RunAtsAnalysisPayload,
    ip_address: str | None = None,
) -> AtsAnalysisOut:
    """Execute deterministic 100-point ATS scoring, JD matching, and optional AI explanation."""
    settings = get_settings()
    weights = settings.ats_weights
    resume = get_owned_resume_or_404(db, payload.resume_id, user.id)

    target_vno = payload.version_no or resume.current_version_no
    version = (
        db.query(ResumeVersion)
        .filter(ResumeVersion.resume_id == resume.id, ResumeVersion.version_no == target_vno)
        .first()
    )
    if not version:
        raise RecussistException(
            "Requested resume version was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
            error_code="VERSION_NOT_FOUND",
        )

    ctx = _collect_resume_context(version)
    section_map: dict[str, dict] = ctx["section_map"]
    raw_text: str = ctx["raw_text"]
    lower_text = raw_text.lower()
    words = re.findall(r"[A-Za-z0-9+#.-]+", raw_text)
    word_count = len(words)

    positive_observations: list[str] = []
    recommendations: list[str] = []
    formatting_issues: list[str] = []

    # ------------------------------------------------------------------
    # 1. Skills & Keyword Relevance (default max 30)
    # ------------------------------------------------------------------
    w_skills = float(weights["skills_keywords"])
    tech_skills = section_map.get("TECHNICAL_SKILLS", {}).get("data", {}).get("items", []) or []
    soft_skills = section_map.get("SOFT_SKILLS", {}).get("data", {}).get("items", []) or []
    detected_known = {
        tok for tok in KNOWN_SKILL_TOKENS if re.search(rf"(?<!\w){re.escape(tok)}(?!\w)", lower_text)
    }
    combined_skills = sorted({*(s.strip() for s in tech_skills if s.strip()), *detected_known}, key=str.lower)
    action_verbs_found = sorted({v for v in STRONG_ACTION_VERBS if re.search(rf"\b{v}\b", lower_text)})

    skill_count_ratio = min(1.0, len(combined_skills) / 10.0)
    verb_ratio = min(1.0, len(action_verbs_found) / 6.0)
    soft_ratio = 1.0 if len(soft_skills) >= 2 else 0.5 if len(soft_skills) == 1 else 0.25

    # Check keyword stuffing (any non-stopword appearing > 14 times in a short resume)
    token_freq = Counter(w.lower() for w in words if len(w) > 2 and w.lower() not in STOPWORDS)
    stuffing_penalty = 0.15 if any(cnt > 14 for cnt in token_freq.values()) else 0.0

    skills_score_ratio = max(0.0, (0.60 * skill_count_ratio + 0.30 * verb_ratio + 0.10 * soft_ratio) - stuffing_penalty)
    skills_earned = round(w_skills * skills_score_ratio, 2)

    if len(combined_skills) >= 8:
        positive_observations.append(f"Strong technical/domain skill coverage ({len(combined_skills)} distinct skills detected).")
    else:
        recommendations.append("Expand your Technical Skills section with 8–12 specific tools, languages, or domain competencies.")

    if len(action_verbs_found) >= 5:
        positive_observations.append(f"Effective use of action verbs ({', '.join(action_verbs_found[:5])}).")
    else:
        recommendations.append("Start experience and project bullet points with strong action verbs (e.g., Engineered, Automated, Reduced).")

    # ------------------------------------------------------------------
    # 2. Job Description Alignment (default max 25)
    # ------------------------------------------------------------------
    w_jd = float(weights["jd_alignment"])
    jd_record: JobDescription | None = None
    job_match_pct: float | None = None
    matched_keywords: list[str] = []
    missing_keywords: list[str] = []
    job_match_summary: JobMatchSummaryOut | None = None

    if payload.job_description_text:
        jd_info = _extract_jd_requirements(payload.job_description_text)
        req_skills: list[str] = jd_info["required_skills"]
        pref_skills: list[str] = jd_info["preferred_skills"]

        matched_req = [s for s in req_skills if re.search(rf"(?<!\w){re.escape(s.lower())}(?!\w)", lower_text)]
        missing_req = [s for s in req_skills if s not in matched_req]
        matched_pref = [s for s in pref_skills if re.search(rf"(?<!\w){re.escape(s.lower())}(?!\w)", lower_text)]
        missing_pref = [s for s in pref_skills if s not in matched_pref]

        req_ratio = (len(matched_req) / len(req_skills)) if req_skills else 0.75
        pref_ratio = (len(matched_pref) / len(pref_skills)) if pref_skills else 0.75

        jd_words = {
            w.lower() for w in re.findall(r"[A-Za-z]{4,}", payload.job_description_text) if w.lower() not in STOPWORDS
        }
        resume_words_set = {w.lower() for w in words if len(w) >= 4}
        overlap_ratio = min(1.0, (len(jd_words & resume_words_set) / max(1, min(30, len(jd_words)))) * 1.3)

        job_match_pct = round((0.65 * req_ratio + 0.15 * pref_ratio + 0.20 * overlap_ratio) * 100.0, 2)
        jd_earned = round(w_jd * (job_match_pct / 100.0), 2)

        matched_keywords = sorted(set(matched_req + matched_pref), key=str.lower)
        missing_keywords = sorted(set(missing_req + missing_pref), key=str.lower)

        jd_record = JobDescription(
            user_id=user.id,
            job_title=truncate_utf8_bytes(payload.job_title or "Target Role", 200) or "Target Role",
            company_name=truncate_utf8_bytes(payload.company_name, 200),
            description_text=payload.job_description_text,
            required_skills_json=json.dumps(req_skills),
            preferred_skills_json=json.dumps(pref_skills),
            experience_requirement=truncate_utf8_bytes(jd_info["experience_requirement"], 150),
            education_requirement=truncate_utf8_bytes(jd_info["education_requirement"], 200),
        )
        db.add(jd_record)
        db.flush()

        job_match_summary = JobMatchSummaryOut(
            job_title=jd_record.job_title,
            company_name=jd_record.company_name,
            match_percentage=job_match_pct,
            required_skills=req_skills,
            preferred_skills=pref_skills,
            matched_skills=matched_keywords,
            missing_skills=missing_keywords,
            experience_requirement=jd_info["experience_requirement"],
            education_requirement=jd_info["education_requirement"],
        )

        if missing_keywords:
            recommendations.append(
                f"Incorporate missing job-description keywords if genuinely possessed: {', '.join(missing_keywords[:8])}."
            )
        else:
            positive_observations.append("High keyword alignment with the supplied job description.")
        jd_findings = f"Matched {len(matched_keywords)} of {len(matched_keywords) + len(missing_keywords)} job requirements ({job_match_pct}% match)."
    else:
        matched_keywords = combined_skills[:15]
        baseline_ratio = min(0.84, 0.45 + 0.04 * min(10, len(combined_skills)))
        jd_earned = round(w_jd * baseline_ratio, 2)
        recommendations.append(
            "Paste a specific Job Description in the Job Matcher to measure exact role-specific keyword gaps."
        )
        jd_findings = "General readiness score computed (no Job Description provided for exact keyword matching)."

    # ------------------------------------------------------------------
    # 3. Resume Structure & Sections (default max 15)
    # ------------------------------------------------------------------
    w_struct = float(weights["structure_sections"])
    required_sections = [
        ("PERSONAL_INFO", "Contact / Personal Information"),
        ("SUMMARY", "Professional Summary"),
        ("TECHNICAL_SKILLS", "Technical Skills"),
        ("EDUCATION", "Education"),
        ("PROJECTS", "Projects"),
    ]
    missing_sections: list[str] = []
    present_core = 0
    for sec_key, sec_label in required_sections:
        if sec_key in section_map and (section_map[sec_key].get("plain_text") or section_map[sec_key].get("data")):
            present_core += 1
        else:
            missing_sections.append(sec_label)

    has_work_or_intern = ("EXPERIENCE" in section_map) or ("INTERNSHIPS" in section_map)
    if has_work_or_intern:
        present_core += 1
    else:
        missing_sections.append("Work Experience / Internships")

    has_cert_bonus = 1 if "CERTIFICATIONS" in section_map else 0
    struct_ratio = min(1.0, (present_core + 0.5 * has_cert_bonus) / 6.2)
    struct_earned = round(w_struct * struct_ratio, 2)

    if not missing_sections:
        positive_observations.append("All core ATS sections (Summary, Skills, Education, Experience/Internships, Projects) are present.")
    else:
        recommendations.append(f"Add clearly titled sections for: {', '.join(missing_sections)}.")

    # ------------------------------------------------------------------
    # 4. Experience & Project Relevance (default max 15)
    # ------------------------------------------------------------------
    w_exp = float(weights["experience_projects"])
    exp_items = section_map.get("EXPERIENCE", {}).get("data", {}).get("items", []) or []
    intern_items = section_map.get("INTERNSHIPS", {}).get("data", {}).get("items", []) or []
    proj_items = section_map.get("PROJECTS", {}).get("data", {}).get("items", []) or []

    total_entries = len(exp_items) + len(intern_items) + len(proj_items)
    quantified_matches = re.findall(
        r"\b\d+(?:\.\d+)?%|\$\d+[kKmMbB]?|\b\d+\s*(?:users|clients|ms|hrs|hours|projects|days|records|x)\b",
        raw_text,
        re.IGNORECASE,
    )

    entries_ratio = min(1.0, total_entries / 3.0) if total_entries > 0 else 0.15
    metrics_ratio = min(1.0, len(quantified_matches) / 3.0)
    exp_earned = round(w_exp * (0.60 * entries_ratio + 0.40 * metrics_ratio), 2)

    if len(quantified_matches) >= 2:
        positive_observations.append(f"Contains {len(quantified_matches)} quantified achievement metrics.")
    else:
        recommendations.append("Quantify impact in your experience and projects using percentages, counts, or latency/time savings.")

    # ------------------------------------------------------------------
    # 5. Formatting & Readability (default max 10)
    # ------------------------------------------------------------------
    w_fmt = float(weights["formatting_readability"])
    fmt_points = w_fmt

    if word_count < 180:
        fmt_points -= 3.5
        formatting_issues.append(f"Resume text is sparse ({word_count} words); aim for 350–850 words.")
    elif word_count > 1200:
        fmt_points -= 2.0
        formatting_issues.append(f"Resume is lengthy ({word_count} words); tighten bullet points to improve recruiter readability.")
    else:
        positive_observations.append(f"Appropriate document length ({word_count} words across {ctx['page_count']} page(s)).")

    if ctx["page_count"] > 2:
        fmt_points -= 1.5
        formatting_issues.append(f"Document spans {ctx['page_count']} pages; 1–2 pages is optimal for most ATS screens.")

    if ctx["has_tables"]:
        fmt_points -= 1.5
        formatting_issues.append("DOCX tables detected; complex nested tables can scramble column order in older ATS parsers.")

    if ctx["multi_col"]:
        fmt_points -= 1.0
        formatting_issues.append("Multi-column PDF block layout detected; verify reading order with a single-column ATS template.")

    bullet_lines = sum(1 for ln in raw_text.splitlines() if ln.strip()[:1] in ("•", "-", "*", "▪"))
    if bullet_lines < 3:
        fmt_points -= 1.5
        formatting_issues.append("Very few bullet points detected; use concise bullet lists rather than dense paragraphs.")

    fmt_earned = round(max(1.0, fmt_points), 2)

    # ------------------------------------------------------------------
    # 6. Contact & Basic Information (default max 5)
    # ------------------------------------------------------------------
    w_contact = float(weights["contact_info"])
    p_info = section_map.get("PERSONAL_INFO", {}).get("data", {}) or {}
    has_name = bool(p_info.get("full_name"))
    has_email = bool(p_info.get("email") or EMAIL_REGEX.search(raw_text))
    has_phone = bool(p_info.get("phone") or PHONE_REGEX.search(raw_text))
    has_links = bool(p_info.get("linkedin") or p_info.get("github") or "linkedin.com" in lower_text or "github.com" in lower_text)

    contact_parts = sum([has_name, has_email, has_phone, has_links])
    contact_earned = round(w_contact * (contact_parts / 4.0), 2)
    if contact_parts < 4:
        missing_c = []
        if not has_name:
            missing_c.append("full name")
        if not has_email:
            missing_c.append("professional email")
        if not has_phone:
            missing_c.append("phone number")
        if not has_links:
            missing_c.append("LinkedIn/GitHub link")
        recommendations.append(f"Ensure header clearly includes: {', '.join(missing_c)}.")

    # ------------------------------------------------------------------
    # Aggregate & Persist
    # ------------------------------------------------------------------
    category_rows = [
        ("skills_keywords", "Skills & Keyword Relevance", w_skills, skills_earned, f"{len(combined_skills)} skills and {len(action_verbs_found)} action verbs detected."),
        ("jd_alignment", "Job Description Alignment", w_jd, jd_earned, jd_findings),
        ("structure_sections", "Resume Structure & Sections", w_struct, struct_earned, f"{present_core}/6 core sections detected."),
        ("experience_projects", "Experience & Project Relevance", w_exp, exp_earned, f"{total_entries} experience/project entries with {len(quantified_matches)} quantified metrics."),
        ("formatting_readability", "Formatting & Readability", w_fmt, fmt_earned, f"{word_count} words, {ctx['page_count']} page(s), {len(formatting_issues)} formatting warning(s)."),
        ("contact_info", "Contact & Basic Information", w_contact, contact_earned, f"{contact_parts}/4 essential contact elements verified."),
    ]

    overall_score = round(min(100.0, sum(row[3] for row in category_rows)), 2)

    # AI Explanation (optional, PII-redacted, never alters deterministic score)
    ai_summary = None
    ai_recs: list[str] = []
    ai_model = None
    ai_status = "UNAVAILABLE"

    if payload.include_ai_feedback:
        anonymized = redact_pii_for_ai(raw_text, full_name=user.full_name)
        ai_summary, ai_recs, ai_model, ai_status = generate_ats_feedback(
            anonymized_resume_text=anonymized,
            overall_score=overall_score,
            missing_keywords=missing_keywords,
            missing_sections=missing_sections,
            job_description_text=payload.job_description_text,
        )

    analysis = AtsAnalysis(
        user_id=user.id,
        resume_id=resume.id,
        resume_version_id=version.id,
        job_description_id=jd_record.id if jd_record else None,
        overall_score=overall_score,
        job_match_percentage=job_match_pct,
        scoring_weights_json=json.dumps(weights),
        matched_keywords_json=json.dumps(matched_keywords),
        missing_keywords_json=json.dumps(missing_keywords),
        missing_sections_json=json.dumps(missing_sections),
        formatting_issues_json=json.dumps(formatting_issues),
        positive_observations_json=json.dumps(positive_observations),
        recommendations_json=json.dumps(recommendations),
        ai_summary=ai_summary,
        ai_recommendations_json=json.dumps(ai_recs),
        ai_model_used=ai_model,
        ai_status=ai_status,
        disclaimer_text=ATS_DISCLAIMER,
    )
    db.add(analysis)
    db.flush()

    cat_out: list[AtsCategoryScoreOut] = []
    for c_key, c_name, c_max, c_earned, c_summary in category_rows:
        pct = round((c_earned / c_max) * 100.0, 2) if c_max > 0 else 0.0
        db.add(
            AtsCategoryScore(
                ats_analysis_id=analysis.id,
                category_key=c_key,
                category_name=c_name,
                max_score=c_max,
                earned_score=c_earned,
                percentage=pct,
                findings_summary=c_summary,
            )
        )
        cat_out.append(
            AtsCategoryScoreOut(
                category_key=c_key,
                category_name=c_name,
                max_score=c_max,
                earned_score=c_earned,
                percentage=pct,
                findings_summary=c_summary,
            )
        )

    resume.latest_ats_score = overall_score
    log_activity(
        db,
        user_id=user.id,
        action_type="ATS_ANALYSIS_COMPLETED",
        entity_type="ATS_ANALYSIS",
        entity_id=analysis.id,
        ip_address=ip_address,
        metadata={"resume_id": resume.id, "overall_score": overall_score, "has_jd": bool(jd_record)},
    )
    db.commit()
    db.refresh(analysis)

    return serialize_ats_analysis(analysis, resume_title=resume.title, version_no=version.version_no, job_match=job_match_summary)


def serialize_ats_analysis(
    analysis: AtsAnalysis,
    *,
    resume_title: str,
    version_no: int,
    job_match: JobMatchSummaryOut | None = None,
) -> AtsAnalysisOut:
    jd = analysis.job_description
    matched = json.loads(analysis.matched_keywords_json or "[]")
    missing = json.loads(analysis.missing_keywords_json or "[]")

    if job_match is None and jd is not None and analysis.job_match_percentage is not None:
        job_match = JobMatchSummaryOut(
            job_title=jd.job_title,
            company_name=jd.company_name,
            match_percentage=float(analysis.job_match_percentage),
            required_skills=json.loads(jd.required_skills_json or "[]"),
            preferred_skills=json.loads(jd.preferred_skills_json or "[]"),
            matched_skills=matched,
            missing_skills=missing,
            experience_requirement=jd.experience_requirement,
            education_requirement=jd.education_requirement,
        )

    return AtsAnalysisOut(
        id=analysis.id,
        resume_id=analysis.resume_id,
        resume_title=resume_title,
        resume_version_id=analysis.resume_version_id,
        version_no=version_no,
        job_description_id=analysis.job_description_id,
        job_title=jd.job_title if jd else None,
        company_name=jd.company_name if jd else None,
        overall_score=float(analysis.overall_score),
        job_match_percentage=float(analysis.job_match_percentage)
        if analysis.job_match_percentage is not None
        else None,
        scoring_weights=json.loads(analysis.scoring_weights_json or "{}"),
        matched_keywords=matched,
        missing_keywords=missing,
        missing_sections=json.loads(analysis.missing_sections_json or "[]"),
        formatting_issues=json.loads(analysis.formatting_issues_json or "[]"),
        positive_observations=json.loads(analysis.positive_observations_json or "[]"),
        recommendations=json.loads(analysis.recommendations_json or "[]"),
        ai_summary=analysis.ai_summary,
        ai_recommendations=json.loads(analysis.ai_recommendations_json or "[]"),
        ai_model_used=analysis.ai_model_used,
        ai_status=analysis.ai_status,
        disclaimer_text=analysis.disclaimer_text,
        categories=[
            AtsCategoryScoreOut(
                category_key=c.category_key,
                category_name=c.category_name,
                max_score=float(c.max_score),
                earned_score=float(c.earned_score),
                percentage=float(c.percentage),
                findings_summary=c.findings_summary,
            )
            for c in analysis.categories
        ],
        job_match=job_match,
        created_at=analysis.created_at,
    )
