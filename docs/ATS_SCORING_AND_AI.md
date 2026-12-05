# How RECUSSIST Calculates ATS Scores vs. AI Feedback

RECUSSIST strictly separates **deterministic scoring calculations** from **optional AI explanations**.

## 1. Deterministic 100-Point ATS Rubric

All category weights are configurable via environment variables (`backend/.env`) and validated to sum to `100`:

| Category | Default Weight | Deterministic Calculation Logic |
|---|---:|---|
| **Skills & Keyword Relevance** | 30 pts | Evaluates extracted technical/soft skills, recognized domain skill taxonomy coverage, strong action verb count (`built`, `engineered`, `automated`, etc.), and applies a keyword-stuffing penalty if non-stopwords repeat excessively. |
| **Job Description Alignment** | 25 pts | When a JD is provided, computes `job_match_percentage` from required skills coverage (65%), preferred skills coverage (15%), and domain term overlap (20%), scaling earned points proportionally. Without a JD, runs a baseline role-readiness assessment capped below full JD precision and prompts the user to supply a JD. |
| **Resume Structure & Sections** | 15 pts | Checks presence of `PERSONAL_INFO`, `SUMMARY`, `TECHNICAL_SKILLS`, `EDUCATION`, `PROJECTS`, `EXPERIENCE`/`INTERNSHIPS`, and `CERTIFICATIONS`. Reports missing sections explicitly. |
| **Experience & Project Relevance** | 15 pts | Counts work/internship/project entries and scans for quantified impact metrics (`%`, `$`, user/latency/count metrics). |
| **Formatting & Readability** | 10 pts | Uses real PDF (`PyMuPDF`) and DOCX (`python-docx`) structural checks: optimal word count (`180–1200`), page count (`1–2`), bullet list presence, and flags DOCX nested tables or multi-column PDF block traps. |
| **Contact & Basic Information** | 5 pts | Verifies full name, valid email pattern, phone number, and LinkedIn/GitHub presence. |

## 2. Server-Side OpenRouter AI Integration

- **Never Invented Scores:** OpenRouter AI **never** modifies or invents the numerical ATS score or category scores. Same resume + same JD always yields the exact same deterministic score.
- **PII Redaction:** Before calling OpenRouter, `redact_pii_for_ai()` strips email addresses, phone numbers, LinkedIn profile URLs, and the candidate's full name.
- **Anti-Fabrication Prompts:** AI writing assistant tasks (`generate_summary`, `improve_bullet`, `fix_grammar`, `suggest_action_verbs`, `enhance_project`, `rewrite_experience`, `recommend_skills`) explicitly forbid inventing degrees, certifications, employers, dates, or fake metrics, and require **explicit user review** before applying suggestions.
- **Graceful Fallback:** If `OPENROUTER_API_KEY` is unconfigured or OpenRouter times out, RECUSSIST sets `ai_status = "UNAVAILABLE"` or `"FALLBACK"` while preserving 100% of deterministic ATS scoring and builder functionality.

## 3. Estimation Disclaimer

Every report stores and displays:
> *"This score is an estimated ATS compatibility assessment computed using RECUSSIST's transparent scoring rules, not a guaranteed score from every employer's proprietary applicant tracking system."*
