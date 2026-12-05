# RECUSSIST — Installation & Execution Guide

## 1. Prerequisites
- **Python 3.12+**
- **Node.js 20+ & npm**
- **Oracle Database 21c XE** (or Oracle 19c/21c/23c) with `XEPDB1` running on port `1521`.

## 2. Configure Oracle Database
1. Verify listener and PDB status:
   ```powershell
   lsnrctl status
   ```
2. Create the dedicated least-privilege `RECUSSIST` user inside `XEPDB1`:
   ```powershell
   sqlplus / as sysdba @database/01_create_user.sql "<YOUR_STRONG_ORACLE_PASSWORD>"
   ```

## 3. Configure Environment Variables
1. Copy `.env.example` to `backend/.env`:
   ```powershell
   Copy-Item .env.example backend\.env
   ```
2. Update `backend/.env` with:
   - `ORACLE_PASSWORD` matching Step 2.
   - Strong random 64-char hex values for `JWT_SECRET_KEY` and `OTP_HMAC_SECRET`.
   - Optional `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` for AI critique and writing suggestions.
   - `SMS_PROVIDER=dev` + `DEV_OTP_MODE=true` for local development testing, OR `twilio`/`msg91` credentials for real SMS delivery (`APP_ENV=production` strictly blocks `DEV_OTP_MODE`).

## 4. Setup Backend & Initialize Oracle Tables
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
cd ..
.\backend\.venv\Scripts\python.exe scripts/init_oracle_schema.py
```

## 5. Setup Frontend
```powershell
cd frontend
npm install
cd ..
```

## 6. Run the Full-Stack Application
Terminal 1 (FastAPI Backend on port `8000`):
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

Terminal 2 (React + Vite Frontend on port `5173`):
```powershell
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser. Swagger API docs are at `http://127.0.0.1:8000/api/docs`.

## 7. Run Automated Tests & Backups
```powershell
# Backend tests (runs against live Oracle 21c XEPDB1)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend production build & Vitest unit tests
cd ..\frontend
npm run build
npm test

# Create local storage + metadata snapshot backup
cd ..
.\backend\.venv\Scripts\python.exe scripts/backup_recussist.py
```
