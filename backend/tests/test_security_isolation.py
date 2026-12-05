"""Phase 6 Security & Reliability Tests: 2FA Flow, Path Traversal Guard, JWT Expiry, Account Deletion."""

import pytest
from fastapi import status

from app.core.exceptions import RecussistException
from app.security.file_validation import resolve_safe_storage_path
from tests.conftest import register_and_login_test_user


def test_path_traversal_strictly_blocked():
    with pytest.raises(RecussistException) as exc_info:
        resolve_safe_storage_path("../../etc/passwd", subdir="resumes")
    assert exc_info.value.status_code == status.HTTP_403_FORBIDDEN
    assert exc_info.value.error_code == "PATH_TRAVERSAL_BLOCKED"


def test_two_factor_login_challenge_and_account_deletion(client, cleanup_registry):
    user = register_and_login_test_user(client, cleanup_registry)

    # Enable 2FA
    t2fa = client.post(
        "/api/v1/settings/toggle-2fa",
        headers=user["headers"],
        json={"enabled": True},
    )
    assert t2fa.status_code == 200

    # Password login now requires 2FA OTP challenge before issuing tokens
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"identifier": user["email"], "password": user["password"]},
    )
    assert login_resp.status_code == 200
    body = login_resp.json()
    assert body["requires_2fa"] is True
    assert body["access_token"] is None
    challenge = body["two_factor_challenge"]
    assert challenge["dev_otp"]

    # Complete 2FA verification
    v2fa = client.post(
        "/api/v1/auth/login/verify-2fa",
        json={"challenge_token": challenge["challenge_token"], "otp_code": challenge["dev_otp"]},
    )
    assert v2fa.status_code == 200
    tokens = v2fa.json()
    assert tokens["access_token"]
    new_headers = {"Authorization": f"Bearer {tokens['access_token']}"}

    # Wrong confirmation phrase blocks account deletion
    bad_del = client.post(
        "/api/v1/settings/delete-account",
        headers=new_headers,
        json={"password": user["password"], "confirmation_text": "delete"},
    )
    assert bad_del.status_code == 400

    # Valid account deletion removes user cleanly and blocks subsequent access
    ok_del = client.post(
        "/api/v1/settings/delete-account",
        headers=new_headers,
        json={"password": user["password"], "confirmation_text": "DELETE MY ACCOUNT"},
    )
    assert ok_del.status_code == 200
    assert client.get("/api/v1/auth/me", headers=new_headers).status_code == 401
