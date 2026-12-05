"""RECUSSIST FastAPI application entry point."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api.v1.router import api_v1_router
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging_config import configure_logging, get_logger
from app.database.init_db import seed_default_templates
from app.database.session import SessionLocal, check_oracle_health
from app.security.rate_limit import limiter

configure_logging()
logger = get_logger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Ensure local storage folders exist and verify Oracle connectivity + template seeds."""
    for folder in ("resumes", "exports", "avatars"):
        (settings.storage_path / folder).mkdir(parents=True, exist_ok=True)

    try:
        if check_oracle_health():
            with SessionLocal() as db:
                seed_default_templates(db)
            logger.info("oracle_startup_ready", service=settings.ORACLE_SERVICE_NAME)
    except Exception as exc:
        logger.warning("oracle_startup_check_deferred", error=str(exc))

    yield


app = FastAPI(
    title="RECUSSIST API",
    description="AI-Powered Resume Intelligence and Career Document Management System",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
register_exception_handlers(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

app.include_router(api_v1_router, prefix=settings.API_V1_PREFIX)


@app.get("/health", tags=["System"])
def health_check() -> dict:
    """System health endpoint verifying live Oracle Database 21c connectivity."""
    oracle_ok = False
    try:
        oracle_ok = check_oracle_health()
    except Exception:
        oracle_ok = False

    return {
        "status": "healthy" if oracle_ok else "degraded",
        "database": "oracle",
        "oracle_connected": oracle_ok,
        "ai_configured": settings.ai_is_configured,
        "sms_provider": settings.SMS_PROVIDER,
    }
