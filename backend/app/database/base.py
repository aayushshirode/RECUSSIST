"""SQLAlchemy Declarative Base and Oracle 21c custom type mappings."""

from datetime import datetime, timezone

from sqlalchemy import SmallInteger, TypeDecorator
from sqlalchemy.orm import DeclarativeBase


def utc_now_naive() -> datetime:
    """Return current UTC timestamp without tzinfo for consistent Oracle TIMESTAMP(6) storage."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class OracleBoolean(TypeDecorator):
    """Map Python bool cleanly to Oracle NUMBER(1) with values 0 and 1."""

    impl = SmallInteger
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        return 1 if bool(value) else 0

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        return bool(int(value))


class Base(DeclarativeBase):
    """Declarative base for all RECUSSIST Oracle ORM models."""
    pass
