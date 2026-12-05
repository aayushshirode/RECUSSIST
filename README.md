# RECUSSIST — AI-Powered Resume Intelligence & Career Document Management System

> **Build Smarter. Score Higher. Get Hired.**

**RECUSSIST** is a production-oriented full-stack SaaS platform for resume analysis, deterministic ATS compatibility scoring, job description matching, structured A4 resume authoring, and versioned document library management.

---

## Core Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide React, React Router, Axios, React Hook Form, Zod
- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, `python-jose` (HS256 JWT), `argon2-cffi` (Argon2id), `SlowAPI`, `structlog`
- **Database (Mandatory):** **Oracle Database 21c** (`python-oracledb` thin mode + SQLAlchemy ORM, 12 normalized relational tables)
- **Document Processing:** `PyMuPDF` (`fitz`), `python-docx`, `ReportLab` (4 distinct A4 PDF layouts)
- **AI Integration:** Server-side **OpenRouter API** with PII redaction, timeouts, retries, and deterministic fallback

---

## Key Capabilities

1. **Multi-Step Registration & Security:** Personal profile + dynamic specialization selector, 6-digit OTP verification (configurable Twilio/MSG91 + isolated development mode), Argon2id password hashing, JWT access/refresh rotation, optional 2FA, account lockout, and verified password reset.
2. **Resume Upload & Structured Extraction:** Strict magic-byte + structural PDF/DOCX validation, SHA-256 duplicate detection, safe UUID file storage, and user-editable section extraction (`v1` preserved).
3. **Deterministic 100-Point ATS Engine & Job Matcher:** Transparent weighted scoring (`Skills 30`, `JD Alignment 25`, `Structure 15`, `Experience/Projects 15`, `Formatting 10`, `Contact 5`) + optional OpenRouter explanation.
4. **Resume Builder & 4 Distinct Templates:** Build new or update existing resumes without overwriting originals across *Modern Professional*, *Minimal ATS-Friendly*, *Technical / Software Engineer*, and *Academic / Fresher*, with live preview and A4 PDF export.
5. **Central Resume Library & Version Control:** Categorized vault, search/date filters, PDF preview, side-by-side version comparison, version restore, archive, Recycle Bin, and account data export/deletion.

---

## Quick Start

1. Follow [`database/README_ORACLE_SETUP.md`](database/README_ORACLE_SETUP.md) and [`docs/INSTALLATION_GUIDE.md`](docs/INSTALLATION_GUIDE.md) to configure Oracle `XEPDB1`, `backend/.env`, and run `scripts/init_oracle_schema.py`.
2. Start backend (`uvicorn app.main:app --reload`) and frontend (`npm run dev`).
3. Browse `http://localhost:5173`.

---

## Documentation Index

- [`docs/PROJECT_REPORT.md`](docs/PROJECT_REPORT.md) — Abstract, Problem Statement, Objectives, Scope, Requirements, Future Scope
- [`docs/SYSTEM_ARCHITECTURE.md`](docs/SYSTEM_ARCHITECTURE.md) — Architecture, DFD (Level 0 & 1), Use Case Diagram, ER Diagram
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) — Complete Oracle 21c 12-Table Relational Dictionary
- [`docs/ATS_SCORING_AND_AI.md`](docs/ATS_SCORING_AND_AI.md) — Deterministic Scoring Rules vs. AI Feedback Architecture
- [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md) — REST Endpoints Reference (`/api/v1/*`)
- [`docs/INSTALLATION_GUIDE.md`](docs/INSTALLATION_GUIDE.md) — Setup, Execution, Testing & Backup Commands
- [`docs/USER_MANUAL.md`](docs/USER_MANUAL.md) — End-User Operational Guide
- [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md) — Automated Verification & Security Test Report
