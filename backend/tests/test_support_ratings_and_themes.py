"""Tests for 4-Theme Persistence, Support Tickets, Persistent Star Ratings & Unicode Download Safety."""

from app.database.session import SessionLocal
from app.models.user import User
from tests.conftest import register_and_login_test_user
from tests.test_builder_and_pdf import _sample_builder_sections


def test_theme_persistence_across_login_and_unicode_download_no_500(client, cleanup_registry):
    user = register_and_login_test_user(client, cleanup_registry)

    # Invalid theme rejected
    bad_theme = client.put(
        "/api/v1/users/theme",
        headers=user["headers"],
        json={"theme_preference": "neon-pink"},
    )
    assert bad_theme.status_code == 400

    # Valid themes persist in Oracle USER_PROFILES
    for theme in ("midnight-black", "navy-blue", "emerald-green", "bright-white"):
        res = client.put(
            "/api/v1/users/theme",
            headers=user["headers"],
            json={"theme_preference": theme},
        )
        assert res.status_code == 200
        assert res.json()["profile"]["theme_preference"] == theme

    client.put(
        "/api/v1/users/theme",
        headers=user["headers"],
        json={"theme_preference": "emerald-green"},
    )
    # Re-login returns persisted Oracle theme
    relogin = client.post(
        "/api/v1/auth/login",
        json={"identifier": user["email"], "password": user["password"]},
    )
    assert relogin.status_code == 200
    assert relogin.json()["user"]["profile"]["theme_preference"] == "emerald-green"

    # Unicode resume title download MUST NOT trigger HTTP 500 latin-1 encoding error
    created = client.post(
        "/api/v1/builder/resumes",
        headers=user["headers"],
        json={
            "title": "Aarav — Software Engineer Resume • 2026",
            "template_key": "modern-professional",
            "sections": _sample_builder_sections(),
        },
    )
    assert created.status_code == 201
    rid = created.json()["id"]
    dl = client.get(f"/api/v1/resumes/{rid}/download", headers=user["headers"])
    assert dl.status_code == 200
    assert dl.content.startswith(b"%PDF-")


def test_support_tickets_ratings_and_ownership_protection(client, cleanup_registry):
    user1 = register_and_login_test_user(client, cleanup_registry, full_name="Reviewer One")
    user2 = register_and_login_test_user(client, cleanup_registry, full_name="Reviewer Two")

    # Site config returns structured centralized fields
    cfg = client.get("/api/v1/support/site-config")
    assert cfg.status_code == 200
    assert cfg.json()["brand_name"] == "Recussist"
    assert cfg.json()["copyright_text"] == "© 2026 Recussist. All Rights Reserved."

    # Submit support ticket
    t_resp = client.post(
        "/api/v1/support/tickets",
        headers=user1["headers"],
        json={
            "subject": "Question about ATS keyword weights",
            "message": "How do I configure weights for JD alignment on my local deployment?",
        },
    )
    assert t_resp.status_code == 201
    assert t_resp.json()["status"] == "OPEN"

    # Submit rating & written review
    rev = client.post(
        "/api/v1/support/reviews",
        headers=user1["headers"],
        json={"rating": 5, "review_text": "Clean ATS scoring and crisp A4 exports."},
    )
    assert rev.status_code == 201
    rev_id = rev.json()["id"]

    # Public reviews never expose reviewer email or mobile
    pub = client.get("/api/v1/support/public-reviews")
    assert pub.status_code == 200
    assert pub.json()["total_reviews"] >= 1
    assert pub.json()["average_rating"] >= 1.0
    for item in pub.json()["reviews"]:
        assert "email" not in item
        assert "mobile_number" not in item

    # User 2 CANNOT modify or delete User 1's review
    assert (
        client.put(
            f"/api/v1/support/reviews/{rev_id}",
            headers=user2["headers"],
            json={"rating": 1, "review_text": "Tampered"},
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/v1/support/reviews/{rev_id}", headers=user2["headers"]
        ).status_code
        == 403
    )

    # Admin can moderate review visibility and update support ticket
    with SessionLocal() as db:
        adm = db.query(User).filter(User.id == user2["user"]["id"]).first()
        adm.role = "ADMIN"
        adm.must_change_password = False
        db.commit()

    mod = client.patch(
        f"/api/v1/admin/reviews/{rev_id}",
        headers=user2["headers"],
        json={"is_approved": False},
    )
    assert mod.status_code == 200
    assert mod.json()["is_approved"] is False
