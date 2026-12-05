# RECUSSIST — Project Report

**Full Title:** RECUSSIST: AI-Powered Resume Intelligence and Career Document Management System  
**Tagline:** *Build Smarter. Score Higher. Get Hired.*

---

## 1. Project Abstract

**RECUSSIST** is a full-stack career document management and resume optimization platform engineered with **React + TypeScript + Tailwind CSS**, **Python FastAPI**, **Oracle Database 21c**, **ReportLab**, **PyMuPDF**, **python-docx**, and server-side **OpenRouter AI**. Unlike generic AI wrappers that hallucinate unverified numbers or hide scoring behind opaque prompts, RECUSSIST calculates Applicant Tracking System (ATS) compatibility through a transparent, configurable **100-point deterministic engine**, paired optionally with PII-redacted qualitative AI recommendations. Users can register securely via multi-step OTP verification, upload and review parsed PDF/DOCX resumes, match them against job descriptions, build or safely branch updated resumes across four distinct A4 layouts, and manage immutable revisions inside a personal Oracle-backed Resume Library.

---

## 2. Problem Statement

Students, fresh graduates, and working professionals frequently face silent rejections from automated Applicant Tracking Systems due to missing role-specific keywords, poorly structured sections, table/column formatting traps, and unquantified project or work descriptions. At the same time:
1. Many free online resume checkers fail to explain *how* their score was derived or ask an LLM to invent an arbitrary number.
2. Unregulated AI tools risk fabricating qualifications or transmitting sensitive personal contact details (`email`, `phone`, `name`) to third-party APIs.
3. Candidates editing resumes manually overwrite earlier versions, lose track of tailored variants sent to different recruiters, and lack a centralized, versioned document vault.

---

## 3. Objectives

- Implement secure multi-step user registration with mobile OTP verification (configurable SMS gateway + separated development test mode), Argon2id password hashing, JWT rotation, optional 2FA, and verified password reset.
- Provide safe PDF and DOCX upload validation (extension, MIME, magic bytes, structural zip/PDF parsing, SHA-256 deduplication) and structured section extraction with user review.
- Engineer a deterministic, configurable 100-point ATS compatibility rubric and Job Description Matcher, augmented by server-side OpenRouter AI feedback with PII redaction and graceful offline fallback.
- Deliver a live-preview Resume Builder supporting both new resume creation and safe branching/versioning of existing uploads across four genuinely distinct A4 PDF templates.
- Build a Central Resume Library with category filters, search, PDF preview/download, version comparison, version restoration, archiving, and a controlled Recycle Bin.
- Persist all structured data in **Oracle Database 21c** with strict per-user ownership isolation.

---

## 4. Scope

**In Scope:**
- User authentication, mobile OTP verification, session management, 2FA, profile customization, account export, and deletion.
- PDF & DOCX ingestion, structured parsing, deterministic ATS evaluation, JD keyword matching, and persistent historical reports.
- Interactive Resume Builder with section reordering, 4 A4 PDF layouts, and AI writing suggestions (summary, bullet improvement, grammar, action verbs, project/experience enhancement, skill ideas) requiring explicit user review.
- Versioned Resume Library with diffing, restore, archive, soft-delete, and backup tooling.

**Out of Scope:**
- Direct integration with third-party employer job boards or automated job applications.
- Client-side AI keys or unverified external database fallback.

---

## 5. Software & Hardware Requirements

### Software Requirements
- **Frontend:** Node.js 20+, React 18, TypeScript 5.6, Vite 6, Tailwind CSS 3.4, React Hook Form, Zod, Axios, Lucide React.
- **Backend:** Python 3.12, FastAPI 0.115, SQLAlchemy 2.0, `python-oracledb` 26.1, Pydantic v2, `argon2-cffi`, `python-jose`, `pymupdf`, `python-docx`, `reportlab`, `httpx`, `slowapi`, `structlog`, `pytest`.
- **Database:** Oracle Database 21c Express Edition (`XEPDB1`) or Enterprise 19c+.
- **External Integrations (Optional / Configurable):** OpenRouter API (AI suggestions), Twilio or MSG91 (Production SMS OTP).

### Hardware Requirements (Minimum Recommended)
- **Processor:** Dual-core 64-bit CPU (4+ cores recommended when running local Oracle XE 21c).
- **RAM:** 8 GB minimum (16 GB recommended for smooth local Oracle + Vite + FastAPI development).
- **Storage:** 15 GB free disk space (Oracle XE installation + local resume vault).

---

## 6. Future Scope

- Multi-language resume parsing and internationalization (i18n).
- Semantic embedding matching alongside deterministic keyword matching.
- Recruiter share-links with expiring time-limited read tokens.
- DOCX export matching all four templates in addition to A4 PDF export.
- Automated scheduled Oracle Data Pump + object-storage backup pipelines.
