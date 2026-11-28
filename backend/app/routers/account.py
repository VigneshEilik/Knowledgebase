"""Signed-in user and their workspaces (no workspace header needed here)."""
from fastapi import APIRouter, Depends, status

from app.auth import User, get_current_user
from app.config import get_settings
from app.models.schemas import MeOut, WorkspaceCreate, WorkspaceOut
from app.repositories import workspaces as ws_repo

router = APIRouter(tags=["account"])


@router.get("/me", response_model=MeOut)
def me(user: User = Depends(get_current_user)):
    workspaces = ws_repo.bootstrap_user(user)
    return MeOut(
        id=user.id,
        email=user.email,
        workspaces=workspaces,
        is_platform_admin=user.email in get_settings().platform_admins,
    )


@router.post("/workspaces", response_model=WorkspaceOut, status_code=status.HTTP_201_CREATED)
def create_workspace(body: WorkspaceCreate, user: User = Depends(get_current_user)):
    return ws_repo.create_workspace(user, body.name.strip())
