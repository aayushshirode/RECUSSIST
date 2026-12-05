"""Application configuration loaded strictly from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import quote_plus

from pydantic import Field, computed_field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
DEFAULT_ENV_FILE = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    """Central validated settings for RECUSSIST backend."""

    model_config = SettingsConfigDict(
        env_file=str(DEFAULT_ENV_FILE),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    APP_ENV: Literal["development", "production", "test"] = "development"
    APP_NAME: str = "RECUSSIST"
    API_V1_PREFIX: str = "/api/v1"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174"

    # Centralized Configurable Support & Contact Details (never fabricated in code)
    SUPPORT_OWNER_NAME: str = ""
    SUPPORT_CONTACT_EMAIL: str = ""
    SUPPORT_CONTACT_PHONE: str = ""

    # Initial Administrator Seed (configured via environment only)
    INITIAL_ADMIN_EMAIL: str = ""
    INITIAL_ADMIN_PASSWORD: str = ""
    INITIAL_ADMIN_NAME: str = "RECUSSIST Administrator"

    # Oracle Database 21c (Mandatory)
    ORACLE_HOST: str = "localhost"
    ORACLE_PORT: int = 1521
    ORACLE_SERVICE_NAME: str = "XEPDB1"
    ORACLE_USER: str = Field(..., min_length=1)
    ORACLE_PASSWORD: str = Field(..., min_length=1)
    ORACLE_POOL_SIZE: int = 10
    ORACLE_MAX_OVERFLOW: int = 10

    # Cryptography & JWT
    JWT_SECRET_KEY: str = Field(..., min_length=32)
    JWT_ALGORITHM: Literal["HS256"] = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    OTP_HMAC_SECRET: str = Field(..., min_length=32)

    # OTP & SMS Gateway
    SMS_PROVIDER: Literal["none", "dev", "twilio", "msg91"] = "none"
    DEV_OTP_MODE: bool = False
    OTP_EXPIRY_MINUTES: int = 5
    OTP_RESEND_COOLDOWN_SECONDS: int = 60
    OTP_MAX_ATTEMPTS: int = 5

    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_FROM_NUMBER: str = ""

    MSG91_AUTH_KEY: str = ""
    MSG91_TEMPLATE_ID: str = ""
    MSG91_SENDER_ID: str = "RECSST"

    # OpenRouter AI Integration (Server-side only)
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_MODEL: str = "openai/gpt-4o-mini"
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_TIMEOUT_SECONDS: int = 25

    # Upload & Storage
    MAX_UPLOAD_SIZE_MB: int = 5
    STORAGE_ROOT: str = str(BACKEND_DIR / "storage")

    # Deterministic ATS Weights (sum must equal 100)
    ATS_WEIGHT_SKILLS_KEYWORDS: int = 30
    ATS_WEIGHT_JD_ALIGNMENT: int = 25
    ATS_WEIGHT_STRUCTURE_SECTIONS: int = 15
    ATS_WEIGHT_EXPERIENCE_PROJECTS: int = 15
    ATS_WEIGHT_FORMATTING_READABILITY: int = 10
    ATS_WEIGHT_CONTACT_INFO: int = 5

    # Login security
    MAX_FAILED_LOGIN_ATTEMPTS: int = 5
    ACCOUNT_LOCKOUT_MINUTES: int = 15

    @model_validator(mode="after")
    def validate_security_and_weights(self) -> "Settings":
        total_weight = (
            self.ATS_WEIGHT_SKILLS_KEYWORDS
            + self.ATS_WEIGHT_JD_ALIGNMENT
            + self.ATS_WEIGHT_STRUCTURE_SECTIONS
            + self.ATS_WEIGHT_EXPERIENCE_PROJECTS
            + self.ATS_WEIGHT_FORMATTING_READABILITY
            + self.ATS_WEIGHT_CONTACT_INFO
        )
        if total_weight != 100:
            raise ValueError(f"ATS weights must sum to 100, got {total_weight}")

        if self.APP_ENV == "production" and self.DEV_OTP_MODE:
            raise ValueError("DEV_OTP_MODE cannot be enabled when APP_ENV=production")

        return self

    @computed_field
    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @computed_field
    @property
    def oracle_sqlalchemy_url(self) -> str:
        user = quote_plus(self.ORACLE_USER)
        password = quote_plus(self.ORACLE_PASSWORD)
        service = quote_plus(self.ORACLE_SERVICE_NAME)
        return (
            f"oracle+oracledb://{user}:{password}"
            f"@{self.ORACLE_HOST}:{self.ORACLE_PORT}/?service_name={service}"
        )

    @computed_field
    @property
    def storage_path(self) -> Path:
        raw = Path(self.STORAGE_ROOT)
        if not raw.is_absolute():
            raw = (PROJECT_ROOT / raw).resolve()
        else:
            raw = raw.resolve()
        return raw

    @computed_field
    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    @computed_field
    @property
    def ats_weights(self) -> dict[str, int]:
        return {
            "skills_keywords": self.ATS_WEIGHT_SKILLS_KEYWORDS,
            "jd_alignment": self.ATS_WEIGHT_JD_ALIGNMENT,
            "structure_sections": self.ATS_WEIGHT_STRUCTURE_SECTIONS,
            "experience_projects": self.ATS_WEIGHT_EXPERIENCE_PROJECTS,
            "formatting_readability": self.ATS_WEIGHT_FORMATTING_READABILITY,
            "contact_info": self.ATS_WEIGHT_CONTACT_INFO,
        }

    @computed_field
    @property
    def ai_is_configured(self) -> bool:
        return bool(self.OPENROUTER_API_KEY and self.OPENROUTER_API_KEY.strip())


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached validated Settings instance."""
    return Settings()
