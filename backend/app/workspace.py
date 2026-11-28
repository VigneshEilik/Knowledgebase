"""Workspace (tenant) context for every request.

The frontend sends the active workspace in the `X-Workspace-Id` header. We verify the
user is a member and return their role. All data access is scoped to this workspace.
"""
import uuid
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException, status

from app.auth import User, get_current_user
from app.repositories import workspaces as ws_repo

ROLE_RANK = {"member": 1, "admin": 2, "owner": 3}


@dataclass(frozen=True)
class WorkspaceCtx:
    user: User
    workspace_id: str
    role: str

    @property
    def is_admin(self) -> bool:
        return ROLE_RANK[self.role] >= ROLE_RANK["admin"]


def get_ctx(
    x_workspace_id: str = Header(..., alias="X-Workspace-Id"),
    user: User = Depends(get_current_user),
) -> WorkspaceCtx:
    try:
        uuid.UUID(x_workspace_id)
    except ValueError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid workspace id") from exc
    role = ws_repo.get_role(x_workspace_id, user.id)
    if role is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You are not a member of this workspace")
    return WorkspaceCtx(user=user, workspace_id=x_workspace_id, role=role)


def require_admin(ctx: WorkspaceCtx = Depends(get_ctx)) -> WorkspaceCtx:
    if not ctx.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only workspace admins can do this")
    return ctx
