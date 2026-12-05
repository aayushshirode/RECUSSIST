# RECUSSIST — System Architecture, DFD, Use Case & ER Diagrams

## 1. Layered System Architecture

```mermaid
flowchart TB
    User["End User Browser (Desktop / Tablet / Mobile)"]
    FE["React 18 + TypeScript + Vite + Tailwind CSS"]
    API["FastAPI REST Gateway (/api/v1/*) + SlowAPI Rate Limiter"]
    AuthSvc["Auth, Argon2id, JWT & OTP/SMS Services"]
    DocSvc["Upload Validation, PyMuPDF/DOCX Parser & ReportLab PDF Engine"]
    AtsSvc["Deterministic 100-pt ATS Engine & JD Matcher"]
    AiSvc["Server-Side OpenRouter AI Service (PII Redacted)"]
    LibSvc["Central Library, Versioning, Diff & Restore Service"]
    Oracle[("Oracle Database 21c XE (XEPDB1 - 12 Tables)")]
    Vault[("Server Filesystem Vault (UUID PDFs / DOCX / Avatars)")]

    User <--> FE
    FE <-->|"HTTPS / JSON + Bearer JWT"| API
    API --> AuthSvc
    API --> DocSvc
    API --> AtsSvc
    API --> AiSvc
    API --> LibSvc
    AuthSvc <--> Oracle
    DocSvc <--> Oracle
    DocSvc <--> Vault
    AtsSvc <--> Oracle
    AtsSvc --> AiSvc
    LibSvc <--> Oracle
    LibSvc <--> Vault
```

---

## 2. Data Flow Diagrams (DFD)

### Level 0 DFD (Context Diagram)

```mermaid
flowchart LR
    Candidate["Candidate / User"]
    SMS["SMS Gateway (Twilio / MSG91 / Dev)"]
    OpenRouter["OpenRouter AI API"]
    System(("RECUSSIST Platform"))

    Candidate -->|"Registration, Resume PDF/DOCX, JD, Builder Edits"| System
    System -->|"OTP Status, ATS Score Reports, A4 PDFs, Version Library"| Candidate
    System -->|"OTP Dispatch Request"| SMS
    System -->|"PII-Redacted Resume Text"| OpenRouter
    OpenRouter -->|"Structured JSON Suggestions"| System
```

### Level 1 DFD (Core Processing Pipelines)

```mermaid
flowchart TD
    U["Authenticated User"]
    P1["1.0 Auth & OTP Verification"]
    P2["2.0 Secure Upload & Section Parser"]
    P3["3.0 Deterministic ATS & JD Matcher"]
    P4["4.0 Builder & ReportLab PDF Generator"]
    P5["5.0 Library & Version Manager"]

    D1[("USERS / PROFILES / SESSIONS / OTP")]
    D2[("RESUMES / VERSIONS / SECTIONS")]
    D3[("JOB_DESCRIPTIONS / ATS_ANALYSIS")]
    D4[("Server File Storage")]

    U --> P1 --> D1
    U --> P2
    P2 -->|"Validated Bytes"| D4
    P2 -->|"Parsed Sections"| D2
    P2 --> P3
    U -->|"Optional Job Description"| P3
    P3 --> D3
    U --> P4
    P4 -->|"A4 PDF Bytes"| D4
    P4 -->|"Immutable Version Snapshot"| D2
    U --> P5
    P5 <--> D2
    P5 <--> D4
```

---

## 3. Use Case Diagram

```mermaid
flowchart LR
    User(["Registered Candidate"])
    Guest(["Unauthenticated Visitor"])

    subgraph RECUSSIST["RECUSSIST System"]
        UC1("Multi-Step Registration & Mobile OTP")
        UC2("Sign In / 2FA / Reset Password")
        UC3("Upload PDF/DOCX & Review Extracted Sections")
        UC4("Run 100-pt ATS Check & Job Description Match")
        UC5("Build New or Update Existing Resume (4 Templates)")
        UC6("Request AI Writing Assistance (Review-Before-Apply)")
        UC7("Compare Versions, Restore, Archive & Download A4 PDF")
        UC8("Manage Profile, Active Sessions, Data Export & Deletion")
    end

    Guest --> UC1
    Guest --> UC2
    User --> UC3
    User --> UC4
    User --> UC5
    User --> UC6
    User --> UC7
    User --> UC8
```

---

## 4. Entity-Relationship (ER) Diagram — Oracle 21c Schema

```mermaid
erDiagram
    USERS ||--|| USER_PROFILES : has
    USERS ||--o{ USER_SESSIONS : owns
    USERS ||--o{ OTP_VERIFICATIONS : triggers
    USERS ||--o{ RESUMES : owns
    USERS ||--o{ JOB_DESCRIPTIONS : creates
    USERS ||--o{ ATS_ANALYSIS : runs
    USERS ||--o{ USER_ACTIVITY_LOGS : generates

    RESUME_TEMPLATES ||--o{ RESUMES : formats
    RESUME_TEMPLATES ||--o{ RESUME_VERSIONS : styles

    RESUMES ||--o{ RESUME_VERSIONS : tracks
    RESUMES ||--o{ RESUME_SECTIONS : contains
    RESUMES ||--o{ ATS_ANALYSIS : evaluated_by

    RESUME_VERSIONS ||--o{ RESUME_SECTIONS : snapshots
    RESUME_VERSIONS ||--o{ ATS_ANALYSIS : analyzed_in

    JOB_DESCRIPTIONS ||--o{ ATS_ANALYSIS : matched_against
    ATS_ANALYSIS ||--o{ ATS_CATEGORY_SCORES : breaks_down
```
