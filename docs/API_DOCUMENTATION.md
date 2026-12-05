# RECUSSIST — REST API Documentation (`/api/v1/`)

Interactive OpenAPI/Swagger docs are served automatically by FastAPI at `/api/docs` and ReDoc at `/api/redoc`.

## System
- `GET /health` — Verifies Oracle Database 21c connectivity (`SELECT 1 FROM DUAL`), AI availability, and SMS gateway mode.

## Authentication (`/api/v1/auth/*`)
- `GET /api/v1/auth/registration-options` — Returns Occupation, Profession, and dynamic Specialization options.
- `POST /api/v1/auth/register/request-otp` — Step 1/2: Validates personal info, checks duplicate email/mobile, generates hashed 6-digit OTP (`5 min` TTL).
- `POST /api/v1/auth/register/resend-otp` — Enforces 60s resend cooldown and max resend attempts.
- `POST /api/v1/auth/register/verify-otp` — Verifies 6-digit OTP, marks single-use, returns signed `registration_token`.
- `POST /api/v1/auth/register/complete` — Step 3: Verifies token + OTP proof, hashes password with Argon2id, creates `USERS` + `USER_PROFILES`, issues JWT access + refresh tokens.
- `POST /api/v1/auth/login` — Email/mobile + password login with lockout tracking and optional 2FA challenge.
- `POST /api/v1/auth/login/verify-2fa` — Completes 2FA login via OTP challenge.
- `POST /api/v1/auth/refresh` — Validates & rotates refresh token bound to `USER_SESSIONS`.
- `POST /api/v1/auth/logout` / `POST /api/v1/auth/logout-all` — Revokes active session(s).
- `POST /api/v1/auth/password-reset/request` | `/verify` | `/confirm` — Verified mobile OTP password reset.
- `GET /api/v1/auth/me` — Returns current authenticated user & profile.
- `POST /api/v1/auth/change-initial-password` — Required initial password rotation for newly provisioned administrator accounts.

## Users, Theme, Dashboard & Settings
- `GET /api/v1/dashboard/overview` — Live counts, score progression, recent resumes, reports, and activity log.
- `GET/PUT /api/v1/users/profile` — Read or update personal/professional profile fields.
- `PUT /api/v1/users/theme` — Persist active UI theme (`midnight-black`, `navy-blue`, `emerald-green`, `bright-white`) in Oracle.

## Support, Feedback & Public Ratings (`/api/v1/support/*`)
- `GET /api/v1/support/site-config` — Public centralized footer & contact details.
- `GET /api/v1/support/public-reviews` — Public approved star ratings, average rating, and non-private review items.
- `POST /api/v1/support/tickets` | `GET /api/v1/support/tickets` — Submit and view user support inquiries.
- `POST /api/v1/support/reviews` | `GET /api/v1/support/reviews/me` | `PUT/DELETE /api/v1/support/reviews/{feedback_id}` — Submit and manage own ratings/reviews.

## Administrator Console (`/api/v1/admin/*` — Strict RBAC, Metadata Only)
- `GET /api/v1/admin/overview` — Aggregate user, resume count, ticket, and rating statistics.
- `GET /api/v1/admin/users` | `PATCH /api/v1/admin/users/{user_id}` — List and edit non-private customer account metadata (no resume contents or secrets).
- `POST /api/v1/admin/users/{user_id}/suspend` | `/reactivate` — Suspend or reactivate customer accounts.
- `DELETE /api/v1/admin/users/{user_id}` — Controlled customer account removal.
- `GET/PATCH /api/v1/admin/support-tickets` — Review and update support ticket status/notes.
- `GET/PATCH /api/v1/admin/reviews` — Review and moderate public feedback approval.
- `POST /api/v1/users/avatar` | `GET /api/v1/users/avatar/{user_id}` — Owner-restricted avatar upload & retrieval.
- `GET /api/v1/settings` — Security flags, active sessions, AI & SMS mode.
- `POST /api/v1/settings/change-password` — Verifies current password and revokes other sessions.
- `POST /api/v1/settings/toggle-2fa` — Enables/disables mobile OTP 2FA.
- `DELETE /api/v1/settings/sessions/{session_id}` — Revokes a specific session.
- `GET /api/v1/settings/export` — Downloads user profile, resume structures, and reports as JSON.
- `POST /api/v1/settings/delete-account` — Password + phrase-confirmed permanent account & file cleanup.

## Resumes, Parser, ATS & AI
- `POST /api/v1/resumes/upload` — Multipart PDF/DOCX upload with extension/MIME/magic-byte/structural checks, SHA-256 deduplication, and structured extraction.
- `GET /api/v1/resumes/{resume_id}` — Owner-only resume detail, sections, and version history.
- `PUT /api/v1/resumes/{resume_id}/extracted-sections` — Saves user-reviewed extraction fixes as a new version.
- `GET /api/v1/resumes/{resume_id}/download` — Authorized file streaming (`?version_no=&inline=`).
- `POST /api/v1/ats/analyze` — Runs deterministic 100-pt ATS scoring + JD Matcher + optional OpenRouter critique.
- `GET /api/v1/ats/reports` | `GET/DELETE /api/v1/ats/reports/{analysis_id}` — Saved ATS report management.
- `GET /api/v1/ai/status` | `POST /api/v1/ai/assist` — Server-side PII-redacted AI writing assistant.

## Resume Builder & Central Library
- `GET /api/v1/builder/templates` — Lists the 4 A4 templates from `RESUME_TEMPLATES`.
- `POST /api/v1/builder/resumes` — Creates a new structured resume & ReportLab A4 PDF.
- `PUT /api/v1/builder/resumes/{resume_id}` — Saves edits as a new version or linked `UPDATED_RESUME` copy without overwriting original.
- `POST /api/v1/builder/preview-pdf` — Streams live A4 PDF from current editor sections.
- `GET /api/v1/library/resumes` — Searches & filters across categories, dates, and Recycle Bin.
- `PATCH /api/v1/library/resumes/{resume_id}/rename` — Renames owned resume.
- `GET /api/v1/library/resumes/{resume_id}/versions` — Lists all immutable revisions.
- `GET /api/v1/library/resumes/{resume_id}/versions/compare` — Section-by-section version diff.
- `POST /api/v1/library/resumes/{resume_id}/restore` — Restores earlier version as `vN+1`.
- `POST /api/v1/library/resumes/{resume_id}/archive` | `/unarchive` — Archive toggles.
- `DELETE /api/v1/library/resumes/{resume_id}` | `POST .../restore-deleted` | `DELETE .../permanent` — Controlled Recycle Bin lifecycle.
