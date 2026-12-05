"""User Profile and Avatar API endpoints (/api/v1/users/*)."""

from pydantic import BaseModel
from fastapi import APIRouter, Depends, File, Request, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import UserOut
from app.schemas.resume import ProfileUpdatePayload
from app.security.dependencies import get_current_user
from app.services import auth_service, user_service

router = APIRouter(prefix="/users", tags=["Users & Profile"])


class ThemeUpdatePayload(BaseModel):
    theme_preference: str


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.put("/theme", response_model=UserOut)
def update_theme(
    request: Request,
    payload: ThemeUpdatePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    """Persist user's chosen UI theme ('midnight-black', 'navy-blue', 'emerald-green', 'bright-white') in Oracle."""
    updated = user_service.update_theme_preference(
        db, user=current_user, theme=payload.theme_preference, ip_address=_client_ip(request)
    )
    return auth_service.serialize_user(updated)


@router.get("/profile", response_model=UserOut)
def get_profile(current_user: User = Depends(get_current_user)) -> UserOut:
    return auth_service.serialize_user(current_user)


@router.put("/profile", response_model=UserOut)
def update_profile(
    request: Request,
    payload: ProfileUpdatePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    updated = user_service.update_user_profile(
        db, user=current_user, payload=payload, ip_address=_client_ip(request)
    )
    return auth_service.serialize_user(updated)


@router.post("/avatar", response_model=UserOut)
async def upload_avatar(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    raw = await file.read()
    updated = user_service.save_user_avatar(
        db,
        user=current_user,
        filename=file.filename or "avatar.png",
        raw_bytes=raw,
        ip_address=_client_ip(request),
    )
    return auth_service.serialize_user(updated)


@router.get("/avatar/{user_id}")
def fetch_own_avatar(
    user_id: int,
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    """Serve user avatar strictly to its authenticated owner."""
    if user_id != current_user.id:
        from fastapi import status
        from app.core.exceptions import RecussistException

        raise RecussistException(
            "Access to another user's avatar is forbidden.",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="FORBIDDEN",
        )
    avatar_path = user_service.get_avatar_file_path(current_user)
    return FileResponse(path=str(avatar_path))
