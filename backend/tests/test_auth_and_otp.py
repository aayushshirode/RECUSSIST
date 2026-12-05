"""Phase 1 Integration & Security Tests: Oracle Health, Registration, OTP, Login, 2FA, Reset."""

from datetime import timedelta

from app.database.base import utc_now_naive
from app.models.user import OtpVerification, User
from tests.conftest import register_and_login_test_user, unique_identity


def test_health_reports_oracle_connected(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["database"] == "oracle"
    assert data["oracle_connected"] is True
    assert data["status"] == "healthy"


def test_full_three_step_registration_and_otp_reuse_blocked(client, db_session, cleanup_registry):
    email, mobile_digits = unique_identity()
    full_mobile = f"+91{mobile_digits}"
    cleanup_registry["emails"].append(email)
    cleanup_registry["mobiles"].append(full_mobile)

    step1 = {
        "full_name": "Priya Nair",
        "email": email,
        "date_of_birth": "2001-08-20",
        "country_code": "+91",
        "mobile_number": mobile_digits,
        "occupation": "Fresher",
        "profession": "Engineering",
        "specialization": "Artificial Intelligence and Data Science",
    }

    r1 = client.post("/api/v1/auth/register/request-otp", json=step1)
    assert r1.status_code == 200
    challenge_token = r1.json()["challenge_token"]
    dev_otp = r1.json()["dev_otp"]
    assert len(dev_otp) == 6

    # Verify OTP is stored hashed (never plaintext) in Oracle OTP_VERIFICATIONS
    otp_row = (
        db_session.query(OtpVerification)
        .filter(OtpVerification.challenge_token == challenge_token)
        .first()
    )
    assert otp_row is not None
    assert otp_row.otp_hash != dev_otp

    # Wrong OTP fails and decrements attempts
    bad_verify = client.post(
        "/api/v1/auth/register/verify-otp",
        json={"challenge_token": challenge_token, "otp_code": "000000" if dev_otp != "000000" else "111111"},
    )
    assert bad_verify.status_code == 400
    assert bad_verify.json()["error"]["code"] == "INVALID_OTP"

    # Correct OTP succeeds
    r2 = client.post(
        "/api/v1/auth/register/verify-otp",
        json={"challenge_token": challenge_token, "otp_code": dev_otp},
    )
    assert r2.status_code == 200
    reg_token = r2.json()["registration_token"]

    # Reusing the same OTP must fail
    reuse = client.post(
        "/api/v1/auth/register/verify-otp",
        json={"challenge_token": challenge_token, "otp_code": dev_otp},
    )
    assert reuse.status_code == 400
    assert reuse.json()["error"]["code"] == "OTP_ALREADY_USED"

    # Weak password rejected
    weak = client.post(
        "/api/v1/auth/register/complete",
        json={
            **step1,
            "registration_token": reg_token,
            "password": "weak",
            "confirm_password": "weak",
        },
    )
    assert weak.status_code == 422

    # Valid completion creates verified Oracle user with Argon2id hash
    r3 = client.post(
        "/api/v1/auth/register/complete",
        json={
            **step1,
            "registration_token": reg_token,
            "password": "SecureUser@2026",
            "confirm_password": "SecureUser@2026",
        },
    )
    assert r3.status_code == 201
    data = r3.json()
    cleanup_registry["user_ids"].append(data["user"]["id"])
    assert data["user"]["is_mobile_verified"] is True
    assert data["user"]["profile"]["specialization"] == "Artificial Intelligence and Data Science"

    db_user = db_session.query(User).filter(User.id == data["user"]["id"]).first()
    assert db_user.password_hash.startswith("$argon2id$")

    # Duplicate email registration blocked at Step 1
    dup = client.post("/api/v1/auth/register/request-otp", json=step1)
    assert dup.status_code == 409


def test_expired_otp_rejected(client, db_session, cleanup_registry):
    email, mobile_digits = unique_identity()
    cleanup_registry["emails"].append(email)
    cleanup_registry["mobiles"].append(f"+91{mobile_digits}")

    r1 = client.post(
        "/api/v1/auth/register/request-otp",
        json={
            "full_name": "Rohan Kulkarni",
            "email": email,
            "date_of_birth": "2000-02-11",
            "country_code": "+91",
            "mobile_number": mobile_digits,
            "occupation": "Student",
            "profession": "Pharmacy",
            "specialization": "B.Pharm",
        },
    )
    assert r1.status_code == 200
    challenge_token = r1.json()["challenge_token"]
    dev_otp = r1.json()["dev_otp"]

    otp_row = (
        db_session.query(OtpVerification)
        .filter(OtpVerification.challenge_token == challenge_token)
        .first()
    )
    otp_row.expires_at = utc_now_naive() - timedelta(minutes=1)
    db_session.commit()

    verify = client.post(
        "/api/v1/auth/register/verify-otp",
        json={"challenge_token": challenge_token, "otp_code": dev_otp},
    )
    assert verify.status_code == 400
    assert verify.json()["error"]["code"] == "OTP_EXPIRED"


def test_login_email_and_mobile_refresh_and_logout_invalidation(client, cleanup_registry):
    account = register_and_login_test_user(client, cleanup_registry)

    # Logout initial session
    out_resp = client.post("/api/v1/auth/logout", headers=account["headers"])
    assert out_resp.status_code == 200

    # Revoked token cannot access /me
    me_after_logout = client.get("/api/v1/auth/me", headers=account["headers"])
    assert me_after_logout.status_code == 401

    # Login via mobile number
    login_mob = client.post(
        "/api/v1/auth/login",
        json={"identifier": account["mobile"], "password": account["password"]},
    )
    assert login_mob.status_code == 200
    tokens = login_mob.json()
    assert tokens["access_token"]
    assert tokens["refresh_token"]

    # Refresh token rotation
    ref = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert ref.status_code == 200
    new_access = ref.json()["access_token"]
    new_refresh = ref.json()["refresh_token"]
    assert new_refresh != tokens["refresh_token"]

    # Old refresh token can no longer be reused
    old_ref = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert old_ref.status_code == 401

    # New access token works on /me
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {new_access}"})
    assert me.status_code == 200
    assert me.json()["email"] == account["email"]


def test_login_lockout_and_password_reset_flow(client, cleanup_registry):
    account = register_and_login_test_user(client, cleanup_registry)

    for _ in range(5):
        fail = client.post(
            "/api/v1/auth/login",
            json={"identifier": account["email"], "password": "WrongPassword!99"},
        )
        assert fail.status_code == 401

    locked = client.post(
        "/api/v1/auth/login",
        json={"identifier": account["email"], "password": account["password"]},
    )
    assert locked.status_code == 423

    # Password reset via verified mobile OTP unlocks and invalidates old sessions
    req = client.post("/api/v1/auth/password-reset/request", json={"identifier": account["email"]})
    assert req.status_code == 200
    challenge_token = req.json()["challenge_token"]
    dev_otp = req.json()["dev_otp"]

    ver = client.post(
        "/api/v1/auth/password-reset/verify",
        json={"challenge_token": challenge_token, "otp_code": dev_otp},
    )
    assert ver.status_code == 200
    reset_token = ver.json()["reset_token"]

    conf = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={
            "reset_token": reset_token,
            "new_password": "BrandNewPass@2026",
            "confirm_password": "BrandNewPass@2026",
        },
    )
    assert conf.status_code == 200

    # Old token invalidated
    me_old = client.get("/api/v1/auth/me", headers=account["headers"])
    assert me_old.status_code == 401

    # Login with new password succeeds
    new_login = client.post(
        "/api/v1/auth/login",
        json={"identifier": account["email"], "password": "BrandNewPass@2026"},
    )
    assert new_login.status_code == 200
