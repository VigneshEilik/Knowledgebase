"""The active workspace: settings, members and invites."""
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.models.schemas import InviteCreate, InviteOut, MembersOut, RoleUpdate, WorkspaceUpdate
from app.repositories import usage as usage_repo
from app.repositories import workspaces as ws_repo
from app.workspace import WorkspaceCtx, get_ctx, require_admin

router = APIRouter(prefix="/workspace", tags=["workspace"])


@router.patch("", status_code=status.HTTP_204_NO_CONTENT)
def rename_workspace(body: WorkspaceUpdate, ctx: WorkspaceCtx = Depends(require_admin)):
    ws_repo.rename(ctx.workspace_id, body.name.strip())


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def delete_workspace(ctx: WorkspaceCtx = Depends(get_ctx)):
    if ctx.role != "owner":
        raise HTTPException(403, "Only the workspace owner can delete it")
    if len(ws_repo.list_for_user(ctx.user.id)) <= 1:
        raise HTTPException(400, "You can't delete your only workspace")
    ws_repo.delete_workspace(ctx.workspace_id)


@router.get("/usage")
def workspace_usage(days: int = Query(30, ge=1, le=365), ctx: WorkspaceCtx = Depends(require_admin)):
    """Token usage of this workspace, per member and per day (workspace admins/owner)."""
    return usage_repo.workspace_usage(ctx.workspace_id, days)


@router.get("/members", response_model=MembersOut)
def list_members(ctx: WorkspaceCtx = Depends(get_ctx)):
    return MembersOut(
        members=ws_repo.list_members(ctx.workspace_id),
        invites=ws_repo.list_invites(ctx.workspace_id) if ctx.is_admin else [],
    )


@router.post("/invites", response_model=InviteOut, status_code=status.HTTP_201_CREATED)
def invite(body: InviteCreate, ctx: WorkspaceCtx = Depends(require_admin)):
    try:
        return ws_repo.create_invite(ctx.workspace_id, body.email, body.role, ctx.user.id)
    except ws_repo.ConflictError as exc:
        raise HTTPException(409, str(exc)) from exc


@router.delete("/invites/{invite_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_invite(invite_id: str, ctx: WorkspaceCtx = Depends(require_admin)):
    if not ws_repo.delete_invite(ctx.workspace_id, invite_id):
        raise HTTPException(404, "Invite not found")


@router.patch("/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def change_role(user_id: str, body: RoleUpdate, ctx: WorkspaceCtx = Depends(require_admin)):
    if user_id == ctx.user.id:
        raise HTTPException(400, "You can't change your own role")
    try:
        ws_repo.update_member_role(ctx.workspace_id, user_id, body.role)
    except ws_repo.NotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc


@router.delete("/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_member(user_id: str, ctx: WorkspaceCtx = Depends(get_ctx)):
    leaving = user_id == ctx.user.id
    if not leaving and not ctx.is_admin:
        raise HTTPException(403, "Only workspace admins can remove members")
    if leaving and len(ws_repo.list_for_user(ctx.user.id)) <= 1:
        raise HTTPException(400, "You can't leave your only workspace")
    try:
        ws_repo.remove_member(ctx.workspace_id, user_id)
    except ws_repo.NotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc
