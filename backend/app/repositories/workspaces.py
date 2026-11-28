"""Workspaces, members and invites."""
from app.auth import User
from app.db import get_pool


class ConflictError(ValueError):
    pass


class NotFoundError(ValueError):
    pass


def get_role(workspace_id: str, user_id: str) -> str | None:
    with get_pool().connection() as conn:
        row = conn.execute(
            "SELECT role FROM workspace_members WHERE workspace_id = %s::uuid AND user_id = %s::uuid",
            (workspace_id, user_id),
        ).fetchone()
    return row["role"] if row else None


def list_for_user(user_id: str) -> list[dict]:
    with get_pool().connection() as conn:
        return conn.execute(
            """
            SELECT w.id::text, w.name, m.role,
                   (SELECT count(*) FROM workspace_members x WHERE x.workspace_id = w.id) AS member_count
            FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id
            WHERE m.user_id = %s::uuid
            ORDER BY w.created_at
            """,
            (user_id,),
        ).fetchall()


def _create(conn, user: User, name: str) -> str:
    ws = conn.execute(
        "INSERT INTO workspaces (name, created_by) VALUES (%s, %s::uuid) RETURNING id::text",
        (name, user.id),
    ).fetchone()
    conn.execute(
        "INSERT INTO workspace_members (workspace_id, user_id, email, role) VALUES (%s::uuid, %s::uuid, %s, 'owner')",
        (ws["id"], user.id, user.email),
    )
    return ws["id"]


def bootstrap_user(user: User) -> list[dict]:
    """On sign-in: accept pending invites for this email, and make sure the user has
    at least one workspace (a personal one is created on first login)."""
    with get_pool().connection() as conn, conn.transaction():
        invites = conn.execute(
            "DELETE FROM workspace_invites WHERE email = %s RETURNING workspace_id, role",
            (user.email,),
        ).fetchall()
        for inv in invites:
            conn.execute(
                """
                INSERT INTO workspace_members (workspace_id, user_id, email, role)
                VALUES (%s, %s::uuid, %s, %s) ON CONFLICT (workspace_id, user_id) DO NOTHING
                """,
                (inv["workspace_id"], user.id, user.email, inv["role"]),
            )
        has_any = conn.execute(
            "SELECT 1 FROM workspace_members WHERE user_id = %s::uuid LIMIT 1", (user.id,)
        ).fetchone()
        if not has_any:
            local = user.email.split("@")[0] or "My"
            _create(conn, user, f"{local}'s workspace")
    return list_for_user(user.id)


def create_workspace(user: User, name: str) -> dict:
    with get_pool().connection() as conn, conn.transaction():
        ws_id = _create(conn, user, name)
    return {"id": ws_id, "name": name, "role": "owner", "member_count": 1}


def rename(workspace_id: str, name: str) -> None:
    with get_pool().connection() as conn:
        conn.execute("UPDATE workspaces SET name = %s WHERE id = %s::uuid", (name, workspace_id))


def delete_workspace(workspace_id: str) -> None:
    with get_pool().connection() as conn:
        conn.execute("DELETE FROM workspaces WHERE id = %s::uuid", (workspace_id,))


def list_members(workspace_id: str) -> list[dict]:
    with get_pool().connection() as conn:
        return conn.execute(
            """
            SELECT user_id::text, email, role, joined_at FROM workspace_members
            WHERE workspace_id = %s::uuid
            ORDER BY CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, joined_at
            """,
            (workspace_id,),
        ).fetchall()


def list_invites(workspace_id: str) -> list[dict]:
    with get_pool().connection() as conn:
        return conn.execute(
            "SELECT id::text, email, role, created_at FROM workspace_invites WHERE workspace_id = %s::uuid ORDER BY created_at DESC",
            (workspace_id,),
        ).fetchall()


def create_invite(workspace_id: str, email: str, role: str, invited_by: str) -> dict:
    email = email.strip().lower()
    with get_pool().connection() as conn, conn.transaction():
        if conn.execute(
            "SELECT 1 FROM workspace_members WHERE workspace_id = %s::uuid AND email = %s",
            (workspace_id, email),
        ).fetchone():
            raise ConflictError(f"{email} is already a member")
        return conn.execute(
            """
            INSERT INTO workspace_invites (workspace_id, email, role, invited_by)
            VALUES (%s::uuid, %s, %s, %s::uuid)
            ON CONFLICT (workspace_id, email) DO UPDATE SET role = EXCLUDED.role
            RETURNING id::text, email, role, created_at
            """,
            (workspace_id, email, role, invited_by),
        ).fetchone()


def delete_invite(workspace_id: str, invite_id: str) -> bool:
    with get_pool().connection() as conn:
        cur = conn.execute(
            "DELETE FROM workspace_invites WHERE id = %s::uuid AND workspace_id = %s::uuid",
            (invite_id, workspace_id),
        )
        return cur.rowcount > 0


def update_member_role(workspace_id: str, user_id: str, role: str) -> None:
    with get_pool().connection() as conn:
        cur = conn.execute(
            "UPDATE workspace_members SET role = %s WHERE workspace_id = %s::uuid AND user_id = %s::uuid AND role <> 'owner'",
            (role, workspace_id, user_id),
        )
        if cur.rowcount == 0:
            raise NotFoundError("Member not found (the owner's role cannot be changed)")


def remove_member(workspace_id: str, user_id: str) -> None:
    with get_pool().connection() as conn:
        cur = conn.execute(
            "DELETE FROM workspace_members WHERE workspace_id = %s::uuid AND user_id = %s::uuid AND role <> 'owner'",
            (workspace_id, user_id),
        )
        if cur.rowcount == 0:
            raise NotFoundError("Member not found (the owner cannot be removed)")
