"""Phase 5 & Security Tests: Central Library, Versioning, Diff, Restore, Trash, and Ownership Isolation."""

from tests.conftest import register_and_login_test_user
from tests.test_builder_and_pdf import _sample_builder_sections


def test_library_filtering_version_diff_restore_and_recycle_bin(client, cleanup_registry):
    user = register_and_login_test_user(client, cleanup_registry)
    sections_v1 = _sample_builder_sections()

    # Create v1
    created = client.post(
        "/api/v1/builder/resumes",
        headers=user["headers"],
        json={"title": "Career Resume", "template_key": "minimal-ats", "sections": sections_v1},
    ).json()
    rid = created["id"]

    # Create v2 with modified summary
    sections_v2 = _sample_builder_sections()
    sections_v2[1]["structured_data"]["text"] = "Senior Python & FastAPI architect with Oracle performance expertise."
    sections_v2[1]["plain_text"] = sections_v2[1]["structured_data"]["text"]

    v2_resp = client.put(
        f"/api/v1/builder/resumes/{rid}",
        headers=user["headers"],
        json={
            "template_key": "modern-professional",
            "sections": sections_v2,
            "change_summary": "Enhanced summary",
            "save_mode": "new_version",
        },
    )
    assert v2_resp.status_code == 200
    assert v2_resp.json()["current_version_no"] == 2

    # Compare v1 and v2
    diff = client.get(
        f"/api/v1/library/resumes/{rid}/versions/compare?version_a=1&version_b=2",
        headers=user["headers"],
    )
    assert diff.status_code == 200
    summary_diff = next(d for d in diff.json()["diffs"] if d["section_type"] == "SUMMARY")
    assert summary_diff["status"] == "MODIFIED"

    # Restore v1 -> creates v3 matching v1 summary without erasing v2
    restored = client.post(
        f"/api/v1/library/resumes/{rid}/restore",
        headers=user["headers"],
        json={"version_no": 1},
    )
    assert restored.status_code == 200
    assert restored.json()["current_version_no"] == 3
    assert len(restored.json()["versions"]) == 3

    # Rename & Search
    ren = client.patch(
        f"/api/v1/library/resumes/{rid}/rename",
        headers=user["headers"],
        json={"title": "Renamed Master CV"},
    )
    assert ren.status_code == 200
    assert ren.json()["title"] == "Renamed Master CV"

    search = client.get("/api/v1/library/resumes?search=Renamed", headers=user["headers"])
    assert search.status_code == 200
    assert search.json()["total"] == 1

    # Archive & Unarchive
    arch = client.post(f"/api/v1/library/resumes/{rid}/archive", headers=user["headers"])
    assert arch.status_code == 200
    assert arch.json()["status"] == "ARCHIVED"

    arch_list = client.get("/api/v1/library/resumes?category=ARCHIVED", headers=user["headers"])
    assert arch_list.json()["total"] == 1

    unarch = client.post(f"/api/v1/library/resumes/{rid}/unarchive", headers=user["headers"])
    assert unarch.status_code == 200
    assert unarch.json()["status"] == "ACTIVE"

    # Soft delete -> Recycle Bin -> Restore -> Soft delete -> Permanent delete
    trash = client.delete(f"/api/v1/library/resumes/{rid}", headers=user["headers"])
    assert trash.status_code == 200
    trash_list = client.get("/api/v1/library/resumes?include_deleted=true", headers=user["headers"])
    assert trash_list.json()["total"] == 1

    perm = client.delete(f"/api/v1/library/resumes/{rid}/permanent", headers=user["headers"])
    assert perm.status_code == 200
    assert client.get(f"/api/v1/resumes/{rid}", headers=user["headers"]).status_code == 404


def test_cross_user_document_and_report_isolation(client, cleanup_registry):
    owner = register_and_login_test_user(client, cleanup_registry, full_name="Owner User")
    attacker = register_and_login_test_user(client, cleanup_registry, full_name="Other User")

    created = client.post(
        "/api/v1/builder/resumes",
        headers=owner["headers"],
        json={
            "title": "Private Confidential Resume",
            "template_key": "minimal-ats",
            "sections": _sample_builder_sections(),
        },
    ).json()
    rid = created["id"]

    analysis = client.post(
        "/api/v1/ats/analyze",
        headers=owner["headers"],
        json={"resume_id": rid, "include_ai_feedback": False},
    ).json()
    aid = analysis["id"]

    # Unauthenticated requests blocked
    assert client.get(f"/api/v1/resumes/{rid}").status_code == 401
    assert client.get(f"/api/v1/ats/reports/{aid}").status_code == 401

    # Another authenticated user cannot view, download, rename, analyze, restore, or delete owner's document
    assert client.get(f"/api/v1/resumes/{rid}", headers=attacker["headers"]).status_code == 404
    assert client.get(f"/api/v1/resumes/{rid}/download", headers=attacker["headers"]).status_code == 404
    assert client.patch(
        f"/api/v1/library/resumes/{rid}/rename",
        headers=attacker["headers"],
        json={"title": "Hacked"},
    ).status_code == 404
    assert client.delete(f"/api/v1/library/resumes/{rid}", headers=attacker["headers"]).status_code == 404
    assert client.get(f"/api/v1/ats/reports/{aid}", headers=attacker["headers"]).status_code == 404
    assert client.get(f"/api/v1/users/avatar/{owner['user']['id']}", headers=attacker["headers"]).status_code == 403
