# RECUSSIST — Automated Testing & Security Verification Report

## 1. Backend Integration, Database & Security Suite (`pytest`)

Executed against live **Oracle Database 21c XE (`XEPDB1`)** via `python-oracledb` and FastAPI `TestClient`:

```text
cd backend
.\.venv\Scripts\python.exe -m pytest -v
============================= 19 passed in 13.61s =============================
```

### Verified Test Cases (19 / 19 Passed)
1. **Oracle Connectivity (`test_health_reports_oracle_connected`)**
2. **Multi-Step Registration & OTP Security (`test_full_three_step_registration_and_otp_reuse_blocked`)**
3. **OTP Expiration (`test_expired_otp_rejected`)**
4. **Email/Mobile Login, Refresh Rotation & Logout (`test_login_email_and_mobile_refresh_and_logout_invalidation`)**
5. **Brute-Force Lockout & Password Reset (`test_login_lockout_and_password_reset_flow`)**
6. **PDF Upload, Deduplication & Section Correction (`test_pdf_upload_extraction_duplicate_check_and_section_correction`)**
7. **DOCX Parsing & Malicious File Rejection (`test_docx_upload_and_malicious_file_rejection`)**
8. **Profile, Avatar, Dashboard & Settings (`test_profile_update_dashboard_overview_and_settings`)**
9. **Deterministic ATS & JD Matching (`test_deterministic_ats_scoring_and_jd_matcher`)**
10. **PII Redaction & AI Fallback (`test_pii_redaction_and_ai_graceful_fallback`)**
11. **Resume Builder & 4 Distinct A4 Templates (`test_list_templates_create_resume_and_render_all_four_a4_templates`)**
12. **Original Upload Preservation (`test_update_uploaded_resume_never_overwrites_original`)**
13. **Library Filters, Version Diff, Restore & Trash (`test_library_filtering_version_diff_restore_and_recycle_bin`)**
14. **Cross-User Isolation (`test_cross_user_document_and_report_isolation`)**
15. **Path Traversal Guard (`test_path_traversal_strictly_blocked`)**
16. **2FA Login & Account Deletion (`test_two_factor_login_challenge_and_account_deletion`)**
17. **Admin RBAC & Privacy Isolation (`test_admin_rbac_and_strict_privacy_isolation`)** — Verifies ordinary users get `403`, initial admin must change password before accessing `/admin/*`, admin views only non-private metadata, admin is blocked (`404`) from customer resumes/downloads/ATS details, and suspension/reactivation/deletion work properly.
18. **Theme Persistence & Unicode Download Safety (`test_theme_persistence_across_login_and_unicode_download_no_500`)** — Verifies all 4 themes persist across Oracle logins and Unicode resume titles download cleanly without HTTP 500 `UnicodeEncodeError`.
19. **Support Tickets, Ratings & Ownership Protection (`test_support_tickets_ratings_and_ownership_protection`)** — Verifies support tickets, 1–5 star ratings, non-private public reviews, cross-user review modification blocking (`403`), and admin moderation.

---

## 2. Frontend TypeScript Build & Unit Tests

```text
cd frontend
npm run build   # tsc && vite build -> 0 errors
npm test        # vitest run -> 1 test file, 6 tests passed
```

Verified:
- Dynamic Specialization dropdown & `Back to Login` navigation on `RegisterPage`.
- Password visibility toggle, Remember Me, Forgot Password, and Signup links on `LoginPage`.
- One-tap cyclic 4-theme switching (`Midnight Black` → `Navy Blue` → `Emerald Green` → `Bright White` → `Midnight Black`) without dropdown/menu, updating `data-theme` and persistence storage.
- 6-digit OTP paste support in `OtpPinInput`.
- Global Footer brand & copyright rendering.
- All 4 distinct resume templates rendering with white paper isolation (`.resume-paper-preview`).
