"""Oracle Database connection pool and session lifecycle management."""

from collections.abc import Generator

import oracledb
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

# Ensure Oracle CLOB fields return natively as Python strings instead of LOB locator streams.
oracledb.defaults.fetch_lobs = False

settings = get_settings()

engine = create_engine(
    settings.oracle_sqlalchemy_url,
    pool_size=settings.ORACLE_POOL_SIZE,
    max_overflow=settings.ORACLE_MAX_OVERFLOW,
    pool_pre_ping=True,
    pool_recycle=1800,
    echo=False,
)

SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
)


def get_db() -> Generator[Session, None, None]:
    """Provide an Oracle transactional DB session with guaranteed rollback on error."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def check_oracle_health() -> bool:
    """Execute lightweight Oracle SELECT 1 FROM DUAL health check."""
    with engine.connect() as conn:
        result = conn.execute(text("SELECT 1 FROM DUAL")).scalar()
        return result == 1
