"""Shared Pydantic schemas and helper constants."""

from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

OCCUPATION_OPTIONS = (
    "Student",
    "Fresher",
    "Working Professional",
    "Freelancer",
    "Business Owner",
    "Other",
)

PROFESSION_OPTIONS = (
    "Engineering",
    "Medical",
    "Pharmacy",
    "Science",
    "Commerce",
    "Management",
    "Arts",
    "Other",
)

SPECIALIZATIONS_BY_PROFESSION: dict[str, list[str]] = {
    "Engineering": [
        "Computer Science and Engineering",
        "Information Technology",
        "Mechanical Engineering",
        "Civil Engineering",
        "Electronics Engineering",
        "Electrical Engineering",
        "Software Engineering",
        "Artificial Intelligence and Data Science",
    ],
    "Pharmacy": [
        "B.Pharm",
        "M.Pharm",
        "Pharmaceutics",
        "Pharmaceutical Chemistry",
        "Pharmacology",
    ],
    "Science": [
        "Microbiology",
        "Biotechnology",
        "Chemistry",
        "Physics",
        "Mathematics",
    ],
    "Management": [
        "Human Resource Management",
        "Finance",
        "Marketing",
        "Business Administration",
    ],
    "Medical": [
        "MBBS",
        "Nursing",
        "Physiotherapy",
        "Dental Sciences",
        "Public Health",
    ],
    "Commerce": [
        "Accounting & Auditing",
        "Banking & Insurance",
        "Taxation",
        "Economics & Finance",
    ],
    "Arts": [
        "English Literature",
        "Psychology",
        "Graphic & UI/UX Design",
        "Mass Communication & Journalism",
    ],
    "Other": [
        "General Studies",
        "Interdisciplinary",
    ],
}


def normalize_mobile(country_code: str, mobile_number: str) -> str:
    """Normalize country code and local number into strict E.164 format (+[digits])."""
    cc_digits = "".join(ch for ch in (country_code or "") if ch.isdigit())
    num_digits = "".join(ch for ch in (mobile_number or "") if ch.isdigit())
    if not cc_digits or len(cc_digits) > 4:
        raise ValueError("Country code must contain 1 to 4 digits.")
    if len(num_digits) < 6 or len(num_digits) > 15:
        raise ValueError("Mobile number must contain between 6 and 15 digits.")
    return f"+{cc_digits}{num_digits}"


def validate_strong_password(password: str) -> str:
    """Validate password complexity requirements."""
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if len(password) > 128:
        raise ValueError("Password must not exceed 128 characters.")
    if not any(c.isupper() for c in password):
        raise ValueError("Password must include at least one uppercase letter.")
    if not any(c.islower() for c in password):
        raise ValueError("Password must include at least one lowercase letter.")
    if not any(c.isdigit() for c in password):
        raise ValueError("Password must include at least one digit.")
    if not any(not c.isalnum() for c in password):
        raise ValueError("Password must include at least one special character.")
    return password


class ApiMessageResponse(BaseModel):
    success: bool = True
    message: str
    data: dict[str, Any] | None = None


class RegisterRequestOtpPayload(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    date_of_birth: date
    country_code: str = Field(..., min_length=2, max_length=6)
    mobile_number: str = Field(..., min_length=6, max_length=20)
    occupation: str = Field(..., min_length=2, max_length=80)
    profession: str = Field(..., min_length=2, max_length=80)
    specialization: str = Field(..., min_length=2, max_length=150)

    @field_validator("email")
    @classmethod
    def clean_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @field_validator("full_name", "occupation", "profession", "specialization")
    @classmethod
    def clean_text(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Field must contain at least 2 characters.")
        return cleaned

    @field_validator("date_of_birth")
    @classmethod
    def validate_dob(cls, v: date) -> date:
        today = date.today()
        age = today.year - v.year - ((today.month, today.day) < (v.month, v.day))
        if v >= today or age < 14 or age > 100:
            raise ValueError("User age must be between 14 and 100 years.")
        return v

    @model_validator(mode="after")
    def validate_dropdowns_and_mobile(self) -> "RegisterRequestOtpPayload":
        if self.occupation not in OCCUPATION_OPTIONS:
            raise ValueError(f"Occupation must be one of: {', '.join(OCCUPATION_OPTIONS)}")
        if self.profession not in PROFESSION_OPTIONS:
            raise ValueError(f"Profession must be one of: {', '.join(PROFESSION_OPTIONS)}")
        self.mobile_number = normalize_mobile(self.country_code, self.mobile_number)
        return self


class OtpChallengeResponse(BaseModel):
    challenge_token: str
    masked_mobile: str
    expires_in_seconds: int
    resend_cooldown_seconds: int
    delivery_mode: str
    notice: str
    dev_otp: str | None = None


class VerifyOtpPayload(BaseModel):
    challenge_token: str = Field(..., min_length=16, max_length=64)
    otp_code: str = Field(..., pattern=r"^\d{6}$")


class ResendOtpPayload(BaseModel):
    challenge_token: str = Field(..., min_length=16, max_length=64)


class VerifyRegistrationOtpResponse(BaseModel):
    verified: bool
    registration_token: str
    masked_mobile: str


class RegisterCompletePayload(RegisterRequestOtpPayload):
    registration_token: str = Field(..., min_length=20)
    password: str
    confirm_password: str

    @field_validator("password")
    @classmethod
    def check_password_strength(cls, v: str) -> str:
        return validate_strong_password(v)

    @model_validator(mode="after")
    def check_passwords_match(self) -> "RegisterCompletePayload":
        if self.password != self.confirm_password:
            raise ValueError("Password and confirm password do not match.")
        return self


class LoginPayload(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class LoginTwoFactorPayload(BaseModel):
    challenge_token: str = Field(..., min_length=16, max_length=64)
    otp_code: str = Field(..., pattern=r"^\d{6}$")


class RefreshTokenPayload(BaseModel):
    refresh_token: str = Field(..., min_length=20)


class PasswordResetRequestPayload(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=255)


class PasswordResetVerifyPayload(BaseModel):
    challenge_token: str = Field(..., min_length=16, max_length=64)
    otp_code: str = Field(..., pattern=r"^\d{6}$")


class PasswordResetConfirmPayload(BaseModel):
    reset_token: str = Field(..., min_length=20)
    new_password: str
    confirm_password: str

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, v: str) -> str:
        return validate_strong_password(v)

    @model_validator(mode="after")
    def check_confirm_match(self) -> "PasswordResetConfirmPayload":
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        return self


class UserProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    date_of_birth: date
    occupation: str
    profession: str
    specialization: str
    target_role: str | None = None
    bio: str | None = None
    linkedin_url: str | None = None
    github_url: str | None = None
    portfolio_url: str | None = None
    location: str | None = None
    avatar_url: str | None = None
    theme_preference: str = "bright-white"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    mobile_number: str
    role: str = "USER"
    is_mobile_verified: bool
    two_factor_enabled: bool
    must_change_password: bool = False
    suspended_at: datetime | None = None
    last_login_at: datetime | None = None
    created_at: datetime
    profile: UserProfileOut | None = None


class ForceChangePasswordPayload(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str
    confirm_password: str

    @field_validator("new_password")
    @classmethod
    def check_strength(cls, v: str) -> str:
        return validate_strong_password(v)

    @model_validator(mode="after")
    def check_match(self) -> "ForceChangePasswordPayload":
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        if self.current_password == self.new_password:
            raise ValueError("New password must differ from your current password.")
        return self


class AuthTokensResponse(BaseModel):
    requires_2fa: bool = False
    access_token: str | None = None
    refresh_token: str | None = None
    token_type: str = "bearer"
    expires_in: int | None = None
    user: UserOut | None = None
    two_factor_challenge: OtpChallengeResponse | None = None
