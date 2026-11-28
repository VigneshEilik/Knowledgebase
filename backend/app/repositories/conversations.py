"""Chat history. Conversations are private to the user who created them."""
from psycopg.types.json import Jsonb

from app.db import get_pool
from app.workspace import WorkspaceCtx

_OWN = "workspace_id = %(ws)s::uuid AND user_id = %(uid)s::uuid"


def _p(ctx: WorkspaceCtx, **extra) -> dict:
    return {"ws": ctx.workspace_id, "uid": ctx.user.id, **extra}


def list_conversations(ctx: WorkspaceCtx, limit: int = 50) -> list[dict]:
    with get_pool().connection() as conn:
        return conn.execute(
            f"SELECT id::text, title, updated_at FROM conversations WHERE {_OWN} ORDER BY updated_at DESC LIMIT %(limit)s",
            _p(ctx, limit=limit),
        ).fetchall()


def create_conversation(ctx: WorkspaceCtx, title: str) -> dict:
    with get_pool().connection() as conn:
        return conn.execute(
            """
            INSERT INTO conversations (workspace_id, user_id, title)
            VALUES (%(ws)s::uuid, %(uid)s::uuid, %(title)s)
            RETURNING id::text, title, updated_at
            """,
            _p(ctx, title=title),
        ).fetchone()


def get_conversation(ctx: WorkspaceCtx, conversation_id: str) -> dict | None:
    with get_pool().connection() as conn:
        return conn.execute(
            f"SELECT id::text, title, updated_at FROM conversations WHERE id = %(id)s::uuid AND {_OWN}",
            _p(ctx, id=conversation_id),
        ).fetchone()


def rename_conversation(ctx: WorkspaceCtx, conversation_id: str, title: str) -> bool:
    with get_pool().connection() as conn:
        cur = conn.execute(
            f"UPDATE conversations SET title = %(title)s WHERE id = %(id)s::uuid AND {_OWN}",
            _p(ctx, id=conversation_id, title=title),
        )
        return cur.rowcount > 0


def delete_conversation(ctx: WorkspaceCtx, conversation_id: str) -> bool:
    with get_pool().connection() as conn:
        cur = conn.execute(
            f"DELETE FROM conversations WHERE id = %(id)s::uuid AND {_OWN}",
            _p(ctx, id=conversation_id),
        )
        return cur.rowcount > 0


def list_messages(conversation_id: str) -> list[dict]:
    with get_pool().connection() as conn:
        return conn.execute(
            "SELECT id, role, content, sources, created_at FROM messages WHERE conversation_id = %s::uuid ORDER BY id",
            (conversation_id,),
        ).fetchall()


def recent_messages(conversation_id: str, limit: int) -> list[dict]:
    with get_pool().connection() as conn:
        rows = conn.execute(
            "SELECT role, content FROM messages WHERE conversation_id = %s::uuid ORDER BY id DESC LIMIT %s",
            (conversation_id, limit),
        ).fetchall()
    return list(reversed(rows))


def add_message(conversation_id: str, role: str, content: str, sources: list | None = None) -> int:
    with get_pool().connection() as conn, conn.transaction():
        row = conn.execute(
            "INSERT INTO messages (conversation_id, role, content, sources) VALUES (%s::uuid, %s, %s, %s) RETURNING id",
            (conversation_id, role, content, Jsonb(sources or [])),
        ).fetchone()
        conn.execute("UPDATE conversations SET updated_at = now() WHERE id = %s::uuid", (conversation_id,))
        return row["id"]
