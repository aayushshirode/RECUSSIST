# RECUSSIST — User Manual

## 1. Registration & Mobile Verification
1. Click **Get Started** on the home page.
2. **Step 1 (Personal Details):** Enter your Full Name, Email, Date of Birth, Mobile Number with Country Code, Occupation, Profession, and dynamic Specialization (or choose *Other / Enter Custom Specialization*).
3. **Step 2 (OTP Verification):** Enter the 6-digit OTP code. In local development testing mode (`DEV_OTP_MODE=true`), an explicit yellow test banner displays the code without claiming SMS carrier transmission.
4. **Step 3 (Password):** Create a strong password (minimum 8 chars with uppercase, lowercase, digit, and special character) to enter the Dashboard.

## 2. Dashboard Overview
- View **Total Saved Resumes**, **Total ATS Analyses**, **Latest ATS Score**, **Average Score**, score progression bars, recently modified resumes, and recent audit activity.
- Use **Quick Upload Resume** or **Build New Resume** directly from the top banner.

## 3. Uploading & Checking a Resume (ATS Checker)
1. Open **ATS Resume Checker** from the sidebar.
2. Drag and drop or browse a **PDF** or **DOCX** file (max 5 MB). Duplicate files trigger a prompt allowing you to reuse the existing document or upload separately.
3. Review and edit extracted contact info, summary, and skills; clicking **Save Corrections** preserves `v1` untouched and saves `v2`.
4. Optionally paste a **Target Job Description** and click **Run ATS Analysis & Save Report**.
5. Inspect category scores (out of 100), matched/missing keywords, formatting warnings, recommendations, and AI feedback (when OpenRouter is configured).

## 4. Building or Updating Resumes
1. Open **Resume Builder**.
2. Choose **Build New Resume** to start fresh, or **Update Existing Resume** to import any uploaded or saved resume.
3. Switch between **Modern Professional**, **Minimal ATS-Friendly**, **Technical / Software Engineer**, and **Academic / Fresher** with live A4 preview.
4. Reorder or toggle section visibility, use **AI Assistant** buttons (reviewing suggestions before clicking *Accept & Apply*), and click **Save Revision** or **Export A4 PDF**.

## 5. Central Resume Library & Version Management
1. Open **My Resume Library** to filter across *Original Uploaded*, *Newly Created*, *Updated Resumes*, *Archived*, and *Recycle Bin*.
2. Preview PDFs, download any version, rename resumes, view **Versions** to compare two revisions side-by-side, and **Restore** an earlier revision as a new active version.

## 6. Profile, Security Settings & Data Control
- **My Profile:** Upload profile photo and update links (`LinkedIn`, `GitHub`, `Portfolio`).
- **Settings:** Enable/disable Mobile OTP 2FA, change password, revoke individual/all sessions, download a JSON export of your account data, or permanently delete your account.
