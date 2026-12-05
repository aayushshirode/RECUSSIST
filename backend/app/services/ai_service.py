"""Server-side OpenRouter AI integration with PII redaction, timeouts, retries, and graceful fallback."""

import json
import re
from typing import Any

import httpx
from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential

from app.core.config import get_settings
from app.core.logging_config import get_logger
from app.schemas.ats import AiAssistRequestPayload, AiAssistResponse

logger = get_logger(__name__)

EMAIL_PII_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_PII_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}")
LINKEDIN_PII_RE = re.compile(r"https?://(?:www\.)?linkedin\.com/in/[^\s,;)]+", re.IGNORECASE)


def redact_pii_for_ai(text: str, full_name: str | None = None) -> str:
    """Strip personal contact identifiers before transmitting resume text to OpenRouter."""
    cleaned = EMAIL_PII_RE.sub("[EMAIL_REDACTED]", text or "")
    cleaned = PHONE_PII_RE.sub("[PHONE_REDACTED]", cleaned)
    cleaned = LINKEDIN_PII_RE.sub("[PROFILE_URL_REDACTED]", cleaned)
    if full_name and len(full_name.strip()) > 2:
        cleaned = re.sub(re.escape(full_name.strip()), "[CANDIDATE]", cleaned, flags=re.IGNORECASE)
    return cleaned


def _extract_json_object(content: str) -> dict[str, Any]:
    """Parse JSON safely, stripping optional markdown code fences."""
    raw = (content or "").strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\s*", "", raw, flags=re.IGNORECASE)
        raw = re.sub(r"\s*```$", "", raw)
    return json.loads(raw)


@retry(
    reraise=True,
    stop=stop_after_attempt(2),
    wait=wait_exponential(multiplier=0.8, min=1, max=3),
    retry=retry_if_exception_type((httpx.TimeoutException, httpx.TransportError)),
)
def _call_openrouter_chat(messages: list[dict[str, str]], max_tokens: int = 700) -> tuple[dict[str, Any], str]:
    settings = get_settings()
    if not settings.ai_is_configured:
        raise RuntimeError("OpenRouter API key is not configured.")

    headers = {
        "Authorization": f"Bearer {settings.OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://recussist.local",
        "X-Title": "RECUSSIST",
    }
    payload = {
        "model": settings.OPENROUTER_MODEL,
        "messages": messages,
        "temperature": 0.3,
        "max_tokens": max_tokens,
        "response_format": {"type": "json_object"},
    }

    url = f"{settings.OPENROUTER_BASE_URL.rstrip('/')}/chat/completions"
    with httpx.Client(timeout=float(settings.OPENROUTER_TIMEOUT_SECONDS)) as client:
        resp = client.post(url, headers=headers, json=payload)

    if resp.status_code >= 400:
        logger.warning("openrouter_api_error", status_code=resp.status_code)
        raise RuntimeError(f"OpenRouter returned HTTP {resp.status_code}")

    body = resp.json()
    usage = body.get("usage") or {}
    logger.info(
        "openrouter_completion_ok",
        model=body.get("model", settings.OPENROUTER_MODEL),
        prompt_tokens=usage.get("prompt_tokens"),
        completion_tokens=usage.get("completion_tokens"),
        total_tokens=usage.get("total_tokens"),
    )
    content = body["choices"][0]["message"]["content"]
    parsed = _extract_json_object(content)
    return parsed, body.get("model", settings.OPENROUTER_MODEL)


def generate_ats_feedback(
    *,
    anonymized_resume_text: str,
    overall_score: float,
    missing_keywords: list[str],
    missing_sections: list[str],
    job_description_text: str | None = None,
) -> tuple[str | None, list[str], str | None, str]:
    """Request structured ATS explanation & actionable critique without changing deterministic score."""
    settings = get_settings()
    if not settings.ai_is_configured:
        return (
            None,
            [],
            None,
            "UNAVAILABLE",
        )

    system_prompt = (
        "You are RECUSSIST's career resume analyst. Explain deterministic ATS scoring results clearly "
        "and provide honest, specific resume improvement advice. NEVER invent fake employers, degrees, "
        "certifications, or metrics. Return strictly valid JSON with keys: "
        '"summary" (string, 2-3 sentences) and "recommendations" (array of 3-5 concise actionable strings).'
    )
    user_prompt = (
        f"Deterministic ATS Score: {overall_score}/100.\n"
        f"Missing Sections: {', '.join(missing_sections) if missing_sections else 'None'}.\n"
        f"Missing Keywords: {', '.join(missing_keywords[:15]) if missing_keywords else 'None'}.\n"
        f"Target Job Description Present: {'Yes' if job_description_text else 'No'}.\n"
        f"Anonymized Resume Content:\n{anonymized_resume_text[:4500]}\n"
    )
    if job_description_text:
        user_prompt += f"\nJob Description Excerpt:\n{job_description_text[:2500]}"

    try:
        parsed, model_used = _call_openrouter_chat(
            [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            max_tokens=600,
        )
        summary = str(parsed.get("summary") or "").strip() or None
        recs = [str(item).strip() for item in (parsed.get("recommendations") or []) if str(item).strip()]
        return summary, recs[:6], model_used, "COMPLETED"
    except Exception as exc:
        logger.warning("openrouter_ats_fallback", error=str(exc))
        return (
            "AI critique is temporarily unavailable; deterministic ATS calculations above remain complete and accurate.",
            [],
            settings.OPENROUTER_MODEL,
            "FALLBACK",
        )


def assist_resume_content(
    payload: AiAssistRequestPayload,
    *,
    user_full_name: str | None = None,
) -> AiAssistResponse:
    """Provide user-reviewed AI writing assistance with strict anti-fabrication rules."""
    settings = get_settings()
    safe_input = redact_pii_for_ai(payload.input_text, full_name=user_full_name)

    if not settings.ai_is_configured:
        return AiAssistResponse(
            available=False,
            task=payload.task,
            suggested_text=payload.input_text,
            suggestions_list=[],
            explanation="OpenRouter AI key is not configured on the server. Set OPENROUTER_API_KEY in backend/.env to enable AI writing assistance.",
            model_used=None,
            requires_user_review=True,
            notice="AI Assistant unavailable — configure OPENROUTER_API_KEY on the backend.",
        )

    task_instructions = {
        "generate_summary": "Draft a concise 2-3 sentence professional summary grounded strictly in the provided skills and background.",
        "improve_bullet": "Rewrite the provided resume bullet point using strong action verbs and clarity without inventing fake numbers.",
        "fix_grammar": "Correct grammar, spelling, and tense consistency while preserving exact factual meaning.",
        "suggest_action_verbs": "Provide 6-8 strong, ATS-friendly action verbs tailored to the input and a polished rewritten sentence.",
        "enhance_project": "Improve the project description to emphasize problem solved, architecture/tools used, and clear outcome without fabricating metrics.",
        "rewrite_experience": "Rewrite the work/internship experience description into crisp, achievement-oriented ATS bullet points using only given facts.",
        "recommend_skills": "Recommend relevant technical/domain skills complementary to the candidate's current background; clearly note they should only add skills they genuinely possess.",
    }

    system_prompt = (
        "You are RECUSSIST's Resume Writing Assistant. "
        "STRICT RULE: Do NOT fabricate or invent qualifications, employers, job titles, dates, certificates, metrics, or projects. "
        "Use ONLY facts provided by the user. "
        "Return strictly valid JSON with keys: "
        '"suggested_text" (string), "suggestions_list" (array of strings), and "explanation" (string).'
    )

    user_prompt = (
        f"Task: {task_instructions[payload.task]}\n"
        f"Target Role: {payload.target_role or 'Not specified'}\n"
        f"Existing Skills: {', '.join(payload.context_skills[:25]) if payload.context_skills else 'Not specified'}\n"
        f"User Content:\n{safe_input}"
    )

    try:
        parsed, model_used = _call_openrouter_chat(
            [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            max_tokens=650,
        )
        return AiAssistResponse(
            available=True,
            task=payload.task,
            suggested_text=str(parsed.get("suggested_text") or safe_input).strip(),
            suggestions_list=[
                str(s).strip() for s in (parsed.get("suggestions_list") or []) if str(s).strip()
            ],
            explanation=str(parsed.get("explanation") or "Review carefully before applying.").strip(),
            model_used=model_used,
            requires_user_review=True,
            notice="Review AI-generated suggestions carefully to verify factual accuracy before applying.",
        )
    except Exception as exc:
        logger.warning("openrouter_assist_failed", task=payload.task, error=str(exc))
        return AiAssistResponse(
            available=False,
            task=payload.task,
            suggested_text=payload.input_text,
            suggestions_list=[],
            explanation="AI service could not be reached right now. Your original text was preserved unchanged.",
            model_used=settings.OPENROUTER_MODEL,
            requires_user_review=True,
            notice="OpenRouter request failed or timed out. Try again shortly.",
        )
