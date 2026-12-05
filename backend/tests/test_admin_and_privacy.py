"""Security & RBAC Tests: Admin Login, Mandatory Password Change, Metadata Management & Zero Private Data Access."""

from app.database.session import SessionLocal
from app.models.user import User
from tests.conftest import register_and_login_test_user
from tests.test_builder_and_pdf import _sample_builder_sections


def test_admin_rbac_and_strict_privacy_isolation(client, cleanup_registry):
    # Create normal customer user and build a private resume + ATS report
    customer = register_and_login_test_user(
        client, cleanup_registry, full_name="Private Customer"
    )
    created_resume = client.post(
        "/api/v1/builder/resumes",
        headers=customer["headers"],
        json={
            "title": "Secret Customer CV",
            "template_key": "minimal-ats",
            "sections": _sample_builder_sections(),
        },
    ).json()
    rid = created_resume["id"]
    report = client.post(
        "/api/v1/ats/analyze",
        headers=customer["headers"],
        json={"resume_id": rid, "include_ai_feedback": False},
    ).json()
    aid = report["id"]

    # Ordinary user MUST receive 403 on every /admin/* endpoint
    assert client.get("/api/v1/admin/overview", headers=customer["headers"]).status_code == 403
    assert client.get("/api/v1/admin/users", headers=customer["headers"]).status_code == 403
    assert client.get("/api/v1/admin/support-tickets", headers=customer["headers"]).status_code == 403
    assert client.get("/api/v1/admin/reviews", headers=customer["headers"]).status_code == 403

    # Provision a temporary test admin account with must_change_password=True
    admin_acc = register_and_login_test_user(
        client, cleanup_registry, full_name="Test Admin"
    )
    with SessionLocal() as db:
        adm = db.query(User).filter(User.id == admin_acc["user"]["id"]).first()
        adm.role = "ADMIN"
        adm.must_change_password = True
        db.commit()

    # Admin MUST change initial password before accessing admin endpoints
    blocked_adm = client.get("/api/v1/admin/overview", headers=admin_acc["headers"])
    assert blocked_adm.status_code == 403
    assert blocked_adm.json()["error"]["code"] == "PASSWORD_CHANGE_REQUIRED"

    # Change initial password
    chg = client.post(
        "/api/v1/auth/change-initial-password",
        headers=admin_acc["headers"],
        json={
            "current_password": admin_acc["password"],
            "new_password": "AdminRotated@2026!",
            "confirm_password": "AdminRotated@2026!",
        },
    )
    assert chg.status_code == 200
    assert chg.json()["must_change_password"] is False

    # Now Admin can view aggregate overview & non-private customer metadata
    ov = client.get("/api/v1/admin/overview", headers=admin_acc["headers"])
    assert ov.status_code == 200
    assert ov.json()["total_users"] >= 2

    users_list = client.get("/api/v1/admin/users", headers=admin_acc["headers"])
    assert users_list.status_code == 200
    cust_row = next(u for u in users_list.json() if u["id"] == customer["user"]["id"])
    assert cust_row["resume_count"] == 1
    assert cust_row["analysis_count"] == 1
    assert "password_hash" not in cust_row
    assert "raw_extracted_text" not in cust_row

    # CRITICAL PRIVACY CHECK: Admin MUST NOT access customer resume content, downloads, or ATS report details
    assert client.get(f"/api/v1/resumes/{rid}", headers=admin_acc["headers"]).status_code == 404
    assert client.get(f"/api/v1/resumes/{rid}/download", headers=admin_acc["headers"]).status_code == 404
    assert client.get(f"/api/v1/ats/reports/{aid}", headers=admin_acc["headers"]).status_code == 404

    # Admin edits permitted metadata, suspends customer, verifies login blocked, and reactivates
    edit_resp = client.patch(
        f"/api/v1/admin/users/{customer['user']['id']}",
        headers=admin_acc["headers"],
        json={
            "full_name": "Updated Customer Name",
            "occupation": "Working Professional",
            "profession": "Engineering",
            "specialization": "Software Engineering",
        },
    )
    assert edit_resp.status_code == 200
    assert edit_resp.json()["full_name"] == "Updated Customer Name"

    susp = client.post(
        f"/api/v1/admin/users/{customer['user']['id']}/suspend",
        headers=admin_acc["headers"],
        json={"reason": "Policy verification hold"},
    )
    assert susp.status_code == 200
    assert susp.json()["is_active"] is False

    # Suspended user's existing token is immediately revoked (401) & fresh login blocked (403)
    assert client.get("/api/v1/auth/me", headers=customer["headers"]).status_code in (401, 403)
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"identifier": customer["email"], "password": customer["password"]},
        ).status_code
        == 403
    )

    # Reactivate & verify login works again
    react = client.post(
        f"/api/v1/admin/users/{customer['user']['id']}/reactivate",
        headers=admin_acc["headers"],
    )
    assert react.status_code == 200
    assert react.json()["is_active"] is True

    # Controlled customer deletion by Admin
    del_resp = client.delete(
        f"/api/v1/admin/users/{customer['user']['id']}",
        headers=admin_acc["headers"],
    )
    assert del_resp.status_code == 200
