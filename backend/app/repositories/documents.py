"""Documents, chunks and search.

Access rule applied in SQL to every read, before anything reaches the LLM:

    chunk.workspace_id = active workspace
    AND (the user uploaded it OR it is shared with the whole workspace)
"""
import json

from psycopg.types.json import Jsonb

from app.db import get_pool
from app.ingestion.chunker import Chunk
from app.workspace import WorkspaceCtx

_ACL = "c.workspace_id = %(ws)s::uuid AND (c.owner_id = %(uid)s::uuid OR c.visibility = 'workspace')"
_DOC_COLS = """id::text, filename, file_type, visibility, status, error, chunk_count, size_bytes,
               created_at, uploader_email, (owner_id = %(uid)s::uuid) AS is_owner"""


def _vec(v: list[float]) -> str:
    return "[" + ",".join(f"{x:.6f}" for x in v) + "]"


def create_document(ctx: WorkspaceCtx, filename: str, file_type: str, visibility: str, size_bytes: int) -> dict:
    with get_pool().connection() as conn:
        return conn.execute(
            f"""
            INSERT INTO documents (workspace_id, owner_id, uploader_email, filename, file_type, visibility, size_bytes)
            VALUES (%(ws)s::uuid, %(uid)s::uuid, %(email)s, %(fn)s, %(ft)s, %(vis)s, %(size)s)
            RETURNING {_DOC_COLS}
            """,
            {
                "ws": ctx.workspace_id, "uid": ctx.user.id, "email": ctx.user.email,
                "fn": filename, "ft": file_type, "vis": visibility, "size": size_bytes,
            },
        ).fetchone()


def store_chunks(document_id: str, chunks: list[Chunk], vectors: list[list[float]]) -> None:
    """Insert chunks and mark the document ready, atomically. No-op if the doc was deleted meanwhile."""
    with get_pool().connection() as conn, conn.transaction():
        doc = conn.execute(
            "SELECT workspace_id, owner_id, visibility FROM documents WHERE id = %s::uuid FOR UPDATE",
            (document_id,),
        ).fetchone()
        if doc is None:
            return
        with conn.cursor() as cur:
            cur.executemany(
                """
                INSERT INTO chunks (document_id, workspace_id, owner_id, visibility, chunk_index, content, metadata, embedding)
                VALUES (%s::uuid, %s, %s, %s, %s, %s, %s, %s::vector)
                """,
                [
                    (document_id, doc["workspace_id"], doc["owner_id"], doc["visibility"],
                     c.index, c.content, Jsonb(c.metadata), _vec(v))
                    for c, v in zip(chunks, vectors, strict=True)
                ],
            )
        conn.execute(
            "UPDATE documents SET status = 'ready', error = NULL, chunk_count = %s WHERE id = %s::uuid",
            (len(chunks), document_id),
        )


def mark_failed(document_id: str, error: str) -> None:
    with get_pool().connection() as conn:
        conn.execute(
            "UPDATE documents SET status = 'failed', error = %s WHERE id = %s::uuid",
            (error[:500], document_id),
        )


def fail_interrupted() -> int:
    """At startup: documents left 'processing' by a crash/restart can never finish.
    (Single backend instance: at startup nothing else can be indexing.)"""
    with get_pool().connection() as conn:
        cur = conn.execute(
            "UPDATE documents SET status = 'failed', error = 'Indexing was interrupted by a server restart. Please upload it again.' "
            "WHERE status = 'processing'"
        )
        return cur.rowcount


def list_documents(ctx: WorkspaceCtx) -> list[dict]:
    with get_pool().connection() as conn:
        return conn.execute(
            f"""
            SELECT {_DOC_COLS} FROM documents
            WHERE workspace_id = %(ws)s::uuid AND (owner_id = %(uid)s::uuid OR visibility = 'workspace')
            ORDER BY created_at DESC
            """,
            {"ws": ctx.workspace_id, "uid": ctx.user.id},
        ).fetchall()


def delete_document(ctx: WorkspaceCtx, document_id: str) -> bool:
    """Uploaders can delete their docs; admins can also delete workspace-shared docs."""
    with get_pool().connection() as conn:
        cur = conn.execute(
            """
            DELETE FROM documents
            WHERE id = %(id)s::uuid AND workspace_id = %(ws)s::uuid
              AND (owner_id = %(uid)s::uuid OR (visibility = 'workspace' AND %(admin)s))
            """,
            {"id": document_id, "ws": ctx.workspace_id, "uid": ctx.user.id, "admin": ctx.is_admin},
        )
        return cur.rowcount > 0


def count_ready(ctx: WorkspaceCtx) -> int:
    with get_pool().connection() as conn:
        return conn.execute(
            """
            SELECT count(*) AS n FROM documents
            WHERE workspace_id = %(ws)s::uuid AND status = 'ready'
              AND (owner_id = %(uid)s::uuid OR visibility = 'workspace')
            """,
            {"ws": ctx.workspace_id, "uid": ctx.user.id},
        ).fetchone()["n"]


def vector_search(ctx: WorkspaceCtx, query_vec: list[float], limit: int) -> list[dict]:
    with get_pool().connection() as conn:
        return conn.execute(
            f"""
            SELECT c.id, c.document_id::text, d.filename, c.content, c.metadata,
                   1 - (c.embedding <=> %(vec)s::vector) AS similarity
            FROM chunks c JOIN documents d ON d.id = c.document_id
            WHERE {_ACL}
            ORDER BY c.embedding <=> %(vec)s::vector
            LIMIT %(limit)s
            """,
            {"vec": _vec(query_vec), "ws": ctx.workspace_id, "uid": ctx.user.id, "limit": limit},
        ).fetchall()


def keyword_search(ctx: WorkspaceCtx, query: str, limit: int) -> list[dict]:
    with get_pool().connection() as conn:
        return conn.execute(
            f"""
            SELECT c.id, c.document_id::text, d.filename, c.content, c.metadata,
                   ts_rank_cd(c.content_tsv, q) AS rank
            FROM chunks c JOIN documents d ON d.id = c.document_id,
                 websearch_to_tsquery('english', %(q)s) q
            WHERE {_ACL} AND c.content_tsv @@ q
            ORDER BY rank DESC
            LIMIT %(limit)s
            """,
            {"q": query, "ws": ctx.workspace_id, "uid": ctx.user.id, "limit": limit},
        ).fetchall()


def metadata_location(metadata) -> str:
    if isinstance(metadata, str):
        metadata = json.loads(metadata)
    return (metadata or {}).get("location", "")
