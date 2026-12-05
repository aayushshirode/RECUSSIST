"""Server-side OpenRouter AI Assistant API endpoints (/api/v1/ai/*)."""

from fastapi import APIRouter, Depends, Request

from app.core.config import get_settings
from app.models.user import User
from app.schemas.ats import AiAssistRequestPayload, AiAssistResponse
from app.security.dependencies import get_current_user
from app.security.rate_limit import limiter
from app.services import ai_service

router = APIRouter(prefix="/ai", tags=["AI Assistant"])


@router.get("/status")
def get_ai_status(current_user: User = Depends(get_current_user)) -> dict:
    """Report server-side AI integration availability without exposing secrets."""
    settings = get_settings()
    return {
        "configured": settings.ai_is_configured,
        "model": settings.OPENROUTER_MODEL,
        "pii_redaction_enabled": True,
    }


@router.post("/assist", response_model=AiAssistResponse)
@limiter.limit("20/minute")
def ai_assist(
    request: Request,
    payload: AiAssistRequestPayload,
    current_user: User = Depends(get_current_user),
) -> AiAssistResponse:
    """Generate AI writing suggestions (requires explicit user review before applying)."""
    return ai_service.assist_resume_content(payload, user_full_name=current_user.full_name)
