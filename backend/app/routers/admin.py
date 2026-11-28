"""Platform admin console (the SaaS operator), gated by PLATFORM_ADMIN_EMAILS."""
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import User, get_current_user
from app.config import get_settings
from app.repositories import admin as admin_repo

router = APIRouter(prefix="/admin", tags=["admin"])


def require_platform_admin(user: User = Depends(get_current_user)) -> User:
    if user.email not in get_settings().platform_admins:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Platform admin access required")
    return user


@router.get("/overview")
def overview(days: int = Query(30, ge=1, le=365), _: User = Depends(require_platform_admin)):
    return admin_repo.overview(days)
