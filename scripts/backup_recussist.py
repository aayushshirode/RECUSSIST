"""Durable Backup Utility for RECUSSIST file storage and Oracle metadata summary."""

import json
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import func  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.database.session import SessionLocal  # noqa: E402
from app.models import AtsAnalysis, Resume, ResumeVersion, User  # noqa: E402


def main() -> None:
    settings = get_settings()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    backup_dir = PROJECT_ROOT / "backups" / f"recussist_backup_{stamp}"
    backup_dir.mkdir(parents=True, exist_ok=True)

    storage_dest = backup_dir / "storage"
    if settings.storage_path.exists():
        shutil.copytree(settings.storage_path, storage_dest, dirs_exist_ok=True)

    with SessionLocal() as db:
        manifest = {
            "timestamp_utc": stamp,
            "oracle_service": settings.ORACLE_SERVICE_NAME,
            "counts": {
                "users": db.query(func.count(User.id)).scalar() or 0,
                "resumes": db.query(func.count(Resume.id)).scalar() or 0,
                "resume_versions": db.query(func.count(ResumeVersion.id)).scalar() or 0,
                "ats_analyses": db.query(func.count(AtsAnalysis.id)).scalar() or 0,
            },
            "note": (
                "Pair this file storage archive with Oracle Data Pump (expdp) of the RECUSSIST "
                "schema for full disaster recovery."
            ),
        }

    (backup_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Backup created successfully at: {backup_dir}")


if __name__ == "__main__":
    main()
