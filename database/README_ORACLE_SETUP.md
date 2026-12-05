# Oracle Database 21c XE Setup Guide for RECUSSIST

RECUSSIST exclusively uses **Oracle Database** (`python-oracledb` thin mode + SQLAlchemy 2.0 ORM). No SQLite, PostgreSQL, MySQL, or NoSQL databases are used.

## Prerequisites

1. **Oracle Database 21c XE** (or Oracle 19c/21c/23c) running locally or accessible via TCP.
2. Verify listener and PDB status:
   ```powershell
   lsnrctl status
   ```
   Ensure `XEPDB1` is `READ WRITE`.

## Step 1: Configure Environment Variables

Copy `.env.example` to `backend/.env` and configure:
- `ORACLE_HOST=localhost`
- `ORACLE_PORT=1521`
- `ORACLE_SERVICE_NAME=XEPDB1`
- `ORACLE_USER=RECUSSIST`
- `ORACLE_PASSWORD=<your-strong-password>`

## Step 2: Create Dedicated Least-Privilege Oracle User

Run as `SYSDBA` inside `XEPDB1`:
```powershell
sqlplus / as sysdba @database/01_create_user.sql "<your-strong-password>"
```

## Step 3: Create Tables & Seed Templates

Run the automated Python initializer (reads `backend/.env`):
```powershell
.\backend\.venv\Scripts\python.exe scripts/init_oracle_schema.py
```

Or run manually in SQL*Plus:
```powershell
sqlplus RECUSSIST@localhost:1521/XEPDB1 @database/02_schema.sql
sqlplus RECUSSIST@localhost:1521/XEPDB1 @database/03_seed_templates.sql
```
