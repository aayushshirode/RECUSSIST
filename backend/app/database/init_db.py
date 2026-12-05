"""Database template seeding, non-destructive Oracle schema migrations, and initial admin provisioning."""

import json
from datetime import date

from sqlalchemy import Engine, inspect, text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging_config import get_logger
from app.models.resume import ResumeTemplate
from app.models.user import User, UserProfile
from app.security.hashing import hash_password

logger = get_logger(__name__)

DEFAULT_TEMPLATES = [
    {
        "template_key": "modern-professional",
        "name": "Modern Professional",
        "description": (
            "Two-column executive layout with navy accent header, sidebar skills & education, "
            "and high-impact experience main column."
        ),
        "category_tag": "Corporate & Business",
        "layout_config_json": json.dumps(
            {
                "layout": "two-column",
                "accent": "#1E3A8A",
                "pageSize": "A4",
                "fontFamily": "Helvetica",
                "sidebarWidth": "32%",
            }
        ),
    },
    {
        "template_key": "minimal-ats",
        "name": "Minimal ATS-Friendly",
        "description": (
            "Single-column, ultra-clean chronological layout optimized for maximum applicant "
            "tracking system parse accuracy."
        ),
        "category_tag": "High ATS Compatibility",
        "layout_config_json": json.dumps(
            {
                "layout": "single-column",
                "accent": "#0F172A",
                "pageSize": "A4",
                "fontFamily": "Helvetica",
                "rules": "thin",
            }
        ),
    },
    {
        "template_key": "technical-engineer",
        "name": "Technical / Software Engineer",
        "description": (
            "Developer-focused grid featuring categorized tech stacks, project architecture "
            "highlights, and engineering links."
        ),
        "category_tag": "Engineering & Tech",
        "layout_config_json": json.dumps(
            {
                "layout": "technical-grid",
                "accent": "#2563EB",
                "pageSize": "A4",
                "fontFamily": "Helvetica",
                "codeAccent": "Courier",
            }
        ),
    },
    {
        "template_key": "academic-fresher",
        "name": "Academic / Fresher",
        "description": (
            "Centered scholarly layout prioritizing academic credentials, CGPA, coursework, "
            "internships, and capstone projects."
        ),
        "category_tag": "Students & Graduates",
        "layout_config_json": json.dumps(
            {
                "layout": "academic-centered",
                "accent": "#1E3A8A",
                "pageSize": "A4",
                "fontFamily": "Times-Roman",
                "educationFirst": True,
            }
        ),
    },
]


def seed_default_templates(db: Session) -> None:
    """Ensure the 4 built-in resume templates exist in Oracle RESUME_TEMPLATES."""
    for tpl in DEFAULT_TEMPLATES:
        existing = (
            db.query(ResumeTemplate)
            .filter(ResumeTemplate.template_key == tpl["template_key"])
            .first()
        )
        if existing:
            existing.name = tpl["name"]
            existing.description = tpl["description"]
            existing.category_tag = tpl["category_tag"]
            existing.layout_config_json = tpl["layout_config_json"]
            existing.is_active = True
        else:
            db.add(ResumeTemplate(**tpl, is_active=True))
    db.commit()


def ensure_oracle_migrations(engine: Engine) -> None:
    """Apply idempotent, non-destructive schema upgrades preserving all existing Oracle data."""
    inspector = inspect(engine)
    tables = {t.lower() for t in inspector.get_table_names()}

    if "users" in tables:
        user_cols = {c["name"].lower() for c in inspector.get_columns("users")}
        with engine.begin() as conn:
            if "role" not in user_cols:
                conn.execute(
                    text("ALTER TABLE USERS ADD (ROLE VARCHAR2(20) DEFAULT 'USER' NOT NULL)")
                )
                conn.execute(
                    text("ALTER TABLE USERS ADD CONSTRAINT CHK_USERS_ROLE CHECK (ROLE IN ('USER', 'ADMIN'))")
                )
            if "must_change_password" not in user_cols:
                conn.execute(
                    text("ALTER TABLE USERS ADD (MUST_CHANGE_PASSWORD NUMBER(1) DEFAULT 0 NOT NULL)")
                )
                conn.execute(
                    text("ALTER TABLE USERS ADD CONSTRAINT CHK_USERS_MUST_PWD CHECK (MUST_CHANGE_PASSWORD IN (0, 1))")
                )
            if "suspended_at" not in user_cols:
                conn.execute(text("ALTER TABLE USERS ADD (SUSPENDED_AT TIMESTAMP(6))"))
            if "suspended_reason" not in user_cols:
                conn.execute(text("ALTER TABLE USERS ADD (SUSPENDED_REASON VARCHAR2(500))"))

    if "user_profiles" in tables:
        prof_cols = {c["name"].lower() for c in inspector.get_columns("user_profiles")}
        with engine.begin() as conn:
            if "theme_preference" not in prof_cols:
                conn.execute(
                    text(
                        "ALTER TABLE USER_PROFILES ADD (THEME_PREFERENCE VARCHAR2(32) DEFAULT 'bright-white' NOT NULL)"
                    )
                )
                conn.execute(
                    text(
                        "ALTER TABLE USER_PROFILES ADD CONSTRAINT CHK_PROFILES_THEME "
                        "CHECK (THEME_PREFERENCE IN ('midnight-black', 'navy-blue', 'emerald-green', 'bright-white'))"
                    )
                )

    if "support_tickets" not in tables:
        with engine.begin() as conn:
            conn.execute(
                text(
                    """
                    CREATE TABLE SUPPORT_TICKETS (
                        ID          NUMBER(19) GENERATED BY DEFAULT AS IDENTITY CONSTRAINT PK_SUPPORT_TICKETS PRIMARY KEY,
                        USER_ID     NUMBER(19)    NOT NULL,
                        SUBJECT     VARCHAR2(200) NOT NULL,
                        MESSAGE     CLOB          NOT NULL,
                        STATUS      VARCHAR2(24)  DEFAULT 'OPEN' NOT NULL CONSTRAINT CHK_TICKETS_STATUS CHECK (STATUS IN ('OPEN', 'IN_REVIEW', 'RESOLVED')),
                        ADMIN_NOTES VARCHAR2(1000),
                        CREATED_AT  TIMESTAMP(6)  DEFAULT SYSTIMESTAMP NOT NULL,
                        UPDATED_AT  TIMESTAMP(6)  DEFAULT SYSTIMESTAMP NOT NULL,
                        CONSTRAINT FK_TICKETS_USER FOREIGN KEY (USER_ID) REFERENCES USERS(ID) ON DELETE CASCADE
                    )
                    """
                )
            )
            conn.execute(text("CREATE INDEX IDX_TICKETS_USER_CREATED ON SUPPORT_TICKETS(USER_ID, CREATED_AT)"))

    if "feedback_ratings" not in tables:
        with engine.begin() as conn:
            conn.execute(
                text(
                    """
                    CREATE TABLE FEEDBACK_RATINGS (
                        ID          NUMBER(19) GENERATED BY DEFAULT AS IDENTITY CONSTRAINT PK_FEEDBACK_RATINGS PRIMARY KEY,
                        USER_ID     NUMBER(19)   NOT NULL,
                        RATING      NUMBER(2)    NOT NULL CONSTRAINT CHK_FEEDBACK_RATING CHECK (RATING BETWEEN 1 AND 5),
                        REVIEW_TEXT CLOB,
                        IS_APPROVED NUMBER(1)    DEFAULT 1 NOT NULL CONSTRAINT CHK_FEEDBACK_APPROVED CHECK (IS_APPROVED IN (0, 1)),
                        CREATED_AT  TIMESTAMP(6) DEFAULT SYSTIMESTAMP NOT NULL,
                        UPDATED_AT  TIMESTAMP(6) DEFAULT SYSTIMESTAMP NOT NULL,
                        CONSTRAINT FK_FEEDBACK_USER FOREIGN KEY (USER_ID) REFERENCES USERS(ID) ON DELETE CASCADE
                    )
                    """
                )
            )
            conn.execute(text("CREATE INDEX IDX_FEEDBACK_APPROVED ON FEEDBACK_RATINGS(IS_APPROVED, CREATED_AT)"))


def seed_initial_admin(db: Session) -> None:
    """Provision initial admin account from environment variables without storing plaintext passwords."""
    settings = get_settings()
    admin_email = settings.INITIAL_ADMIN_EMAIL.strip().lower()
    admin_password = settings.INITIAL_ADMIN_PASSWORD

    if not admin_email or not admin_password:
        return

    existing = (
        db.query(User)
        .filter(User.email == admin_email, User.deleted_at.is_(None))
        .first()
    )

    if existing:
        if existing.role != "ADMIN":
            # Promote existing record cleanly to ADMIN and require initial admin password change
            existing.role = "ADMIN"
            existing.password_hash = hash_password(admin_password)
            existing.must_change_password = True
            existing.is_active = True
            existing.suspended_at = None
            existing.suspended_reason = None
            existing.failed_login_attempts = 0
            existing.locked_until = None
            db.commit()
            logger.info("initial_admin_promoted", user_id=existing.id)
        return

    admin_user = User(
        full_name=settings.INITIAL_ADMIN_NAME.strip() or "RECUSSIST Administrator",
        email=admin_email,
        mobile_number="+0000000000",
        password_hash=hash_password(admin_password),
        is_mobile_verified=True,
        is_active=True,
        two_factor_enabled=False,
        role="ADMIN",
        must_change_password=True,
    )
    db.add(admin_user)
    db.flush()

    db.add(
        UserProfile(
            user_id=admin_user.id,
            date_of_birth=date(2000, 1, 1),
            occupation="Working Professional",
            profession="Engineering",
            specialization="Platform Administration",
            theme_preference="navy-blue",
        )
    )
    db.commit()
    logger.info("initial_admin_seeded", user_id=admin_user.id)
