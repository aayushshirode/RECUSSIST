# RECUSSIST — Oracle Database 21c Schema Dictionary

RECUSSIST strictly uses **Oracle Database** (`python-oracledb` + SQLAlchemy 2.0 ORM) in Pluggable Database `XEPDB1`. No fallback or alternative databases are used.

## Table Inventory (14 Normalized Tables)

| # | Table Name | Purpose | Primary Key | Key Constraints & Relations |
|---|---|---|---|---|
| 1 | `USERS` | Core authentication credentials, role (`USER`/`ADMIN`), verification, lockout, suspension & 2FA flags | `ID` (`IDENTITY`) | `UQ_USERS_EMAIL`, `UQ_USERS_MOBILE`, `CHK_USERS_ROLE`, `CHK_USERS_MUST_PWD` |
| 2 | `USER_PROFILES` | Personal & academic/professional profile fields and persistent `THEME_PREFERENCE` | `ID` (`IDENTITY`) | `FK_PROFILES_USER` -> `USERS(ID)` (`ON DELETE CASCADE`), `UQ_USER_PROFILES_USER`, `CHK_PROFILES_THEME` |
| 3 | `USER_SESSIONS` | Persistent refresh token hashes & session revocation tracking | `ID` (`IDENTITY`) | `UQ_SESSIONS_JTI`, `FK_SESSIONS_USER` -> `USERS(ID)` (`ON DELETE CASCADE`) |
| 4 | `OTP_VERIFICATIONS` | Hashed 6-digit OTP challenges (`REGISTRATION`, `LOGIN_2FA`, `PASSWORD_RESET`) | `ID` (`IDENTITY`) | `UQ_OTP_CHALLENGE`, `CHK_OTP_PURPOSE`, `CHK_OTP_USED` |
| 5 | `RESUME_TEMPLATES` | Seeded 4 distinct A4 template definitions & layout configs | `ID` (`IDENTITY`) | `UQ_TEMPLATES_KEY` |
| 6 | `RESUMES` | Master document metadata, category, hash, status & soft-delete flags | `ID` (`IDENTITY`) | `FK_RESUMES_OWNER`, self-FK `FK_RESUMES_PARENT`, `FK_RESUMES_TEMPLATE` |
| 7 | `RESUME_VERSIONS` | Immutable per-revision metadata, file storage path & extracted text | `ID` (`IDENTITY`) | `UQ_RESUME_VERSION_NO (RESUME_ID, VERSION_NO)` |
| 8 | `RESUME_SECTIONS` | Normalized structured resume sections (`PERSONAL_INFO`, `EDUCATION`, `EXPERIENCE`, etc.) | `ID` (`IDENTITY`) | `FK_SECTIONS_RESUME`, `FK_SECTIONS_VERSION`, `CHK_SECTIONS_TYPE` |
| 9 | `JOB_DESCRIPTIONS` | Saved target job descriptions & extracted skill/experience/education criteria | `ID` (`IDENTITY`) | `FK_JDS_USER` -> `USERS(ID)` |
| 10 | `ATS_ANALYSIS` | Saved ATS compatibility reports, matched/missing keywords & AI status | `ID` (`IDENTITY`) | `FK_ATS_USER`, `FK_ATS_RESUME`, `FK_ATS_VERSION`, `FK_ATS_JD` |
| 11 | `ATS_CATEGORY_SCORES` | Normalized 6-category score breakdown per analysis | `ID` (`IDENTITY`) | `FK_CAT_ATS` -> `ATS_ANALYSIS(ID)` (`ON DELETE CASCADE`) |
| 12 | `USER_ACTIVITY_LOGS` | Sanitized security & career action audit trail | `ID` (`IDENTITY`) | `FK_LOGS_USER` -> `USERS(ID)` (`ON DELETE SET NULL`) |
| 13 | `SUPPORT_TICKETS` | User support inquiries, status workflow, and admin notes | `ID` (`IDENTITY`) | `FK_TICKETS_USER` -> `USERS(ID)` (`ON DELETE CASCADE`), `CHK_TICKETS_STATUS` |
| 14 | `FEEDBACK_RATINGS` | Persistent 1–5 star ratings, written reviews, and public approval flag | `ID` (`IDENTITY`) | `FK_FEEDBACK_USER` -> `USERS(ID)` (`ON DELETE CASCADE`), `CHK_FEEDBACK_RATING` |

## SQL Scripts
- `database/01_create_user.sql` — Provisions least-privilege `RECUSSIST` schema owner in `XEPDB1`.
- `database/02_schema.sql` — Creates all 14 tables, `CHECK` constraints, `FOREIGN KEY` constraints, and indexes.
- `database/03_seed_templates.sql` — Idempotent `MERGE` seeding the 4 built-in resume templates.
- `database/04_admin_and_support_migration.sql` — Non-destructive upgrade adding admin RBAC, theme persistence, support tickets, and ratings without altering existing user data.
