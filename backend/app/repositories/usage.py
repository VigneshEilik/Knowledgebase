"""LLM token usage: recording and reporting."""
import logging

from app.db import get_pool

log = logging.getLogger("pocrag.usage")


def record(
    workspace_id: str,
    user_id: str,
    conversation_id: str | None,
    kind: str,
    model: str,
    usage,
) -> None:
    """Store one LLM call's token usage. Never raises: usage tracking must not break chat."""
    if usage is None:
        return
    try:
        details = getattr(usage, "completion_tokens_details", None)
        with get_pool().connection() as conn:
            conn.execute(
                """
                INSERT INTO usage_events
                  (workspace_id, user_id, conversation_id, kind, model, input_tokens, output_tokens, reasoning_tokens)
                VALUES (%s::uuid, %s::uuid, %s::uuid, %s, %s, %s, %s, %s)
                """,
                (
                    workspace_id, user_id, conversation_id, kind, model,
                    getattr(usage, "prompt_tokens", 0) or 0,
                    getattr(usage, "completion_tokens", 0) or 0,
                    getattr(details, "reasoning_tokens", 0) or 0,
                ),
            )
    except Exception:
        log.exception("Could not record usage")


def daily_series(conn, days: int, workspace_id: str | None = None) -> list[dict]:
    """Input/output tokens per UTC day for the last `days` days, including empty days."""
    where = "AND e.workspace_id = %(ws)s::uuid" if workspace_id else ""
    return conn.execute(
        f"""
        SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
               coalesce(sum(e.input_tokens), 0)::bigint  AS input_tokens,
               coalesce(sum(e.output_tokens), 0)::bigint AS output_tokens,
               count(e.id)                               AS requests
        FROM generate_series(
               (now() AT TIME ZONE 'utc')::date - (%(days)s - 1),
               (now() AT TIME ZONE 'utc')::date, interval '1 day') AS d(day)
        LEFT JOIN usage_events e
               ON (e.created_at AT TIME ZONE 'utc')::date = d.day {where}
        GROUP BY d.day ORDER BY d.day
        """,
        {"days": days, "ws": workspace_id},
    ).fetchall()


def workspace_usage(workspace_id: str, days: int) -> dict:
    with get_pool().connection() as conn:
        totals = conn.execute(
            """
            SELECT coalesce(sum(input_tokens), 0)::bigint AS input_tokens,
                   coalesce(sum(output_tokens), 0)::bigint AS output_tokens,
                   count(*) AS requests
            FROM usage_events
            WHERE workspace_id = %(ws)s::uuid AND created_at >= now() - make_interval(days => %(days)s)
            """,
            {"ws": workspace_id, "days": days},
        ).fetchone()
        members = conn.execute(
            """
            SELECT m.user_id::text, m.email, m.role,
                   coalesce(sum(e.input_tokens), 0)::bigint  AS input_tokens,
                   coalesce(sum(e.output_tokens), 0)::bigint AS output_tokens,
                   count(e.id) AS requests,
                   max(e.created_at) AS last_used
            FROM workspace_members m
            LEFT JOIN usage_events e
                   ON e.user_id = m.user_id AND e.workspace_id = m.workspace_id
                  AND e.created_at >= now() - make_interval(days => %(days)s)
            WHERE m.workspace_id = %(ws)s::uuid
            GROUP BY m.user_id, m.email, m.role
            ORDER BY coalesce(sum(e.input_tokens + e.output_tokens), 0) DESC, m.email
            """,
            {"ws": workspace_id, "days": days},
        ).fetchall()
        series = daily_series(conn, days, workspace_id)
    return {"days": days, "totals": totals, "members": members, "daily": series}
