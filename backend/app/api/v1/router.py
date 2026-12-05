"""Version 1 API router aggregation."""

from fastapi import APIRouter

from app.api.v1 import (
    admin,
    ai,
    ats,
    auth,
    builder,
    dashboard,
    library,
    resumes,
    settings,
    support,
    users,
)

api_v1_router = APIRouter()
api_v1_router.include_router(auth.router)
api_v1_router.include_router(users.router)
api_v1_router.include_router(dashboard.router)
api_v1_router.include_router(settings.router)
api_v1_router.include_router(resumes.router)
api_v1_router.include_router(ats.router)
api_v1_router.include_router(ai.router)
api_v1_router.include_router(builder.router)
api_v1_router.include_router(library.router)
api_v1_router.include_router(support.router)
api_v1_router.include_router(admin.router)
