# RECUSSIST — Automated Testing & Security Verification Report

## 1. Backend Integration, Database & Security Suite (`pytest`)

Executed against live **Oracle Database 21c XE (`XEPDB1`)** via `python-oracledb` and FastAPI `TestClient`:

```text
cd backend
.\.venv\Scripts\python.exe -m pytest -v
============================= 16 passed in 12.33s =============================
```

### Verified Test Cases (16 / 16 Passed)
1. **Oracle Connectivity (`test_health_reports_oracle_connected`)** — Confirms `/health` executes `SELECT 1 FROM DUAL` against Oracle 21c and reports `"oracle_connected": true`.
2. **Multi-Step Registration & OTP Security (`test_full_three_step_registration_and_otp_reuse_blocked`)** — Verifies 3-step registration, hashed OTP storage (`otp_hash != dev_otp`), wrong OTP attempt decrement, reuse rejection (`OTP_ALREADY_USED`), weak password rejection (`422`), Argon2id hashing (`$argon2id$`), and duplicate email rejection (`409`).
3. **OTP Expiration (`test_expired_otp_rejected`)** — Verifies expired OTP challenges return `OTP_EXPIRED`.
4. **Email/Mobile Login, Refresh Rotation & Logout (`test_login_email_and_mobile_refresh_and_logout_invalidation`)** — Verifies logout session revocation (`401` on revoked JWT), mobile login, refresh token rotation, and old refresh token rejection.
5. **Brute-Force Lockout & Password Reset (`test_login_lockout_and_password_reset_flow`)** — Verifies 5 failed logins trigger `423 Locked`, OTP-verified password reset unlocks the account, revokes older sessions, and allows sign-in with the new password.
6. **PDF Upload, Deduplication & Section Correction (`test_pdf_upload_extraction_duplicate_check_and_section_correction`)** — Verifies valid PDF ingestion, structured section parsing, SHA-256 duplicate detection (`409 DUPLICATE_RESUME`), non-destructive `v2` correction, and PDF download.
7. **DOCX Parsing & Malicious File Rejection (`test_docx_upload_and_malicious_file_rejection`)** — Verifies executable bytes disguised as `.pdf` (`MZ\x90\x00`) are rejected with `INVALID_FILE_SIGNATURE`, `.txt` rejected, and valid `.docx` extracted.
8. **Profile, Avatar, Dashboard & Settings (`test_profile_update_dashboard_overview_and_settings`)** — Verifies profile persistence, PNG magic-byte avatar upload, live dashboard metrics, 2FA toggle, and JSON account export.
9. **Deterministic ATS & JD Matching (`test_deterministic_ats_scoring_and_jd_matcher`)** — Verifies 6-category scoring summing to 100 max points, matched/missing JD skill extraction, Oracle report persistence, and identical repeatable scores.
10. **PII Redaction & AI Fallback (`test_pii_redaction_and_ai_graceful_fallback`)** — Verifies email, phone, name, and LinkedIn handle stripping prior to OpenRouter payloads and clean fallback when `OPENROUTER_API_KEY` is unset.
11. **Resume Builder & 4 Distinct A4 Templates (`test_list_templates_create_resume_and_render_all_four_a4_templates`)** — Verifies Oracle template seeding (`modern-professional`, `minimal-ats`, `technical-engineer`, `academic-fresher`) and valid A4 ReportLab PDF rendering (`PyMuPDF` verified dimensions & selectable text).
12. **Original Upload Preservation (`test_update_uploaded_resume_never_overwrites_original`)** — Verifies editing an uploaded resume branches an `UPDATED_RESUME` linked via `parent_resume_id` while keeping the original at `v1`.
13. **Library Filters, Version Diff, Restore & Trash (`test_library_filtering_version_diff_restore_and_recycle_bin`)** — Verifies version comparison (`MODIFIED` diff), restore creating `v3`, rename, search, archive/unarchive, soft delete, and permanent cleanup.
14. **Cross-User Isolation (`test_cross_user_document_and_report_isolation`)** — Verifies unauthenticated (`401`) and cross-user (`404`/`403`) blocking across resumes, downloads, renames, deletes, ATS reports, and avatars.
15. **Path Traversal Guard (`test_path_traversal_strictly_blocked`)** — Verifies `../../etc/passwd` resolves to `403 PATH_TRAVERSAL_BLOCKED`.
16. **2FA Login & Account Deletion (`test_two_factor_login_challenge_and_account_deletion`)** — Verifies 2FA OTP enforcement on login and confirmed account deletion purging access.

---

## 2. Frontend TypeScript Build & Unit Tests

```text
cd frontend
npm run build   # tsc && vite build -> 1674 modules transformed, 0 errors
npm test        # vitest run -> 1 test file, 3 tests passed
```

Verified:
- Dynamic Specialization dropdown transitions when Profession changes (`Engineering` -> `Pharmacy` -> `Management`).
- Login form input rendering and validation bindings.
- Live preview rendering across all 4 distinct templates (`modern-professional`, `minimal-ats`, `technical-engineer`, `academic-fresher`).
