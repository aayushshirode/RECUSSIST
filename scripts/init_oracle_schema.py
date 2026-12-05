"""Idempotent Oracle 21c schema and template seed initializer for RECUSSIST."""

import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import inspect, text  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.database.base import Base  # noqa: E402
from app.database.init_db import (  # noqa: E402
    ensure_oracle_migrations,
    seed_default_templates,
    seed_initial_admin,
)
from app.database.session import SessionLocal, engine  # noqa: E402
import app.models  # noqa: F401, E402  # Register all ORM models on Base.metadata


def split_sql_statements(sql_text: str) -> list[str]:
    """Split Oracle SQL DDL script on statement-terminating semicolons."""
    statements: list[str] = []
    current: list[str] = []
    for line in sql_text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("--"):
            continue
        current.append(line)
        if stripped.endswith(";"):
            stmt = "\n".join(current).rstrip()[:-1].strip()
            if stmt:
                statements.append(stmt)
            current = []
    if current:
        stmt = "\n".join(current).strip()
        if stmt:
            statements.append(stmt)
    return statements


def main() -> None:
    settings = get_settings()
    print(
        f"Connecting to Oracle Database: {settings.ORACLE_HOST}:{settings.ORACLE_PORT}/"
        f"{settings.ORACLE_SERVICE_NAME} as {settings.ORACLE_USER}"
    )

    inspector = inspect(engine)
    existing_tables = {t.lower() for t in inspector.get_table_names()}

    if "users" not in existing_tables:
        schema_file = PROJECT_ROOT / "database" / "02_schema.sql"
        sql_text = schema_file.read_text(encoding="utf-8")
        statements = split_sql_statements(sql_text)
        with engine.begin() as conn:
            for stmt in statements:
                conn.execute(text(stmt))
        print(f"Executed {len(statements)} Oracle DDL statements from database/02_schema.sql.")
    else:
        ensure_oracle_migrations(engine)
        Base.metadata.create_all(bind=engine)
        print("Oracle schema tables verified and non-destructive migrations applied.")

    with SessionLocal() as db:
        seed_default_templates(db)
        seed_initial_admin(db)
        print("Seeded 4 default resume templates and checked initial admin provisioning.")

    inspector = inspect(engine)
    final_tables = sorted(t.upper() for t in inspector.get_table_names())
    print(f"Active Oracle tables ({len(final_tables)}): {', '.join(final_tables)}")


if __name__ == "__main__":
    main()
