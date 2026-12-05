"""Pytest fixtures running against live Oracle Database 21c (no SQLite/mocks)."""

import shutil
import uuid
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.database.session import SessionLocal
from app.main import app
from app.models.audit import UserActivityLog
from app.models.user import OtpVerification, User


@pytest.fixture(scope="function")
def db_session():
    """Provide an Oracle DB session for test setup/assertions."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="function")
def client() -> Generator[TestClient, None, None]:
    """Provide FastAPI TestClient and reset in-memory rate limiter counters per test."""
    if hasattr(app.state, "limiter") and hasattr(app.state.limiter, "_storage"):
        try:
            app.state.limiter._storage.reset()
        except Exception:
            pass
    with TestClient(app) as tc:
        yield tc


@pytest.fixture
def cleanup_registry():
    """Track created test emails/mobiles/user_ids and clean up Oracle rows & files on teardown."""
    created_emails: list[str] = []
    created_mobiles: list[str] = []
    created_user_ids: list[int] = []

    yield {
        "emails": created_emails,
        "mobiles": created_mobiles,
        "user_ids": created_user_ids,
    }

    settings = get_settings()
    with SessionLocal() as db:
        users = []
        if created_user_ids:
            users.extend(db.query(User).filter(User.id.in_(created_user_ids)).all())
        if created_emails:
            users.extend(db.query(User).filter(User.email.in_(created_emails)).all())
        if created_mobiles:
            users.extend(db.query(User).filter(User.mobile_number.in_(created_mobiles)).all())

        seen_ids = set()
        for user in users:
            if user.id in seen_ids:
                continue
            seen_ids.add(user.id)
            db.query(UserActivityLog).filter(UserActivityLog.user_id == user.id).delete()
            db.delete(user)

            # Remove test-created files on disk
            for sub in ("resumes", "exports", "avatars"):
                user_dir = Path(settings.storage_path) / sub / str(user.id)
                if user_dir.exists():
                    shutil.rmtree(user_dir, ignore_errors=True)

        if created_mobiles:
            db.query(OtpVerification).filter(
                OtpVerification.mobile_number.in_(created_mobiles)
            ).delete(synchronize_session=False)
        db.commit()


def unique_identity() -> tuple[str, str]:
    """Return unique test email and Indian mobile digits."""
    uid = uuid.uuid4().hex[:10]
    num = str(int(uid[:8], 16) % 90000000 + 10000000)
    return f"recussist_{uid}@example.com", f"98{num}"


def register_and_login_test_user(
    client: TestClient,
    cleanup_registry: dict,
    *,
    full_name: str = "Aarav Sharma",
    profession: str = "Engineering",
    specialization: str = "Computer Science and Engineering",
    password: str = "StrongPass@2026!",
) -> dict:
    """Helper executing full 3-step verified registration against Oracle DB."""
    email, mobile_digits = unique_identity()
    full_mobile = f"+91{mobile_digits}"
    cleanup_registry["emails"].append(email)
    cleanup_registry["mobiles"].append(full_mobile)

    step1_payload = {
        "full_name": full_name,
        "email": email,
        "date_of_birth": "2002-05-14",
        "country_code": "+91",
        "mobile_number": mobile_digits,
        "occupation": "Student",
        "profession": profession,
        "specialization": specialization,
    }
    otp_resp = client.post("/api/v1/auth/register/request-otp", json=step1_payload)
    assert otp_resp.status_code == 200, otp_resp.text
    otp_data = otp_resp.json()
    assert otp_data["dev_otp"], "DEV_OTP_MODE must be active in development tests"

    verify_resp = client.post(
        "/api/v1/auth/register/verify-otp",
        json={
            "challenge_token": otp_data["challenge_token"],
            "otp_code": otp_data["dev_otp"],
        },
    )
    assert verify_resp.status_code == 200, verify_resp.text
    reg_token = verify_resp.json()["registration_token"]

    complete_resp = client.post(
        "/api/v1/auth/register/complete",
        json={
            **step1_payload,
            "registration_token": reg_token,
            "password": password,
            "confirm_password": password,
        },
    )
    assert complete_resp.status_code == 201, complete_resp.text
    auth_data = complete_resp.json()
    cleanup_registry["user_ids"].append(auth_data["user"]["id"])
    return {
        "email": email,
        "mobile": full_mobile,
        "password": password,
        "access_token": auth_data["access_token"],
        "refresh_token": auth_data["refresh_token"],
        "user": auth_data["user"],
        "headers": {"Authorization": f"Bearer {auth_data['access_token']}"},
    }
