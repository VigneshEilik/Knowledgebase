"""Platform-wide reporting for platform admins (the SaaS operator).

Reads Supabase's auth.users for sign-up details. Passwords are never readable: Supabase
stores only a one-way hash, and this module does not select it.
"""
from app.db import get_pool
from app.repositories.usage import daily_series


def overview(days: int) -> dict:
    p = {"days": days}
    with get_pool().connection() as conn:
        totals = conn.execute(
            """
            SELECT
              (SELECT count(*) FROM auth.users)                         AS users,
              (SELECT count(*) FROM auth.users
                 WHERE created_at >= now() - make_interval(days => %(days)s)) AS new_users,
              (SELECT count(*) FROM workspaces)                         AS workspaces,
              (SELECT count(*) FROM documents)                          AS documents,
              (SELECT count(*) FROM conversations)                      AS conversations,
              (SELECT count(*) FROM messages WHERE role = 'user')       AS questions,
              (SELECT coalesce(sum(input_tokens), 0)::bigint  FROM usage_events
                 WHERE created_at >= now() - make_interval(days => %(days)s)) AS input_tokens,
              (SELECT coalesce(sum(output_tokens), 0)::bigint FROM usage_events
                 WHERE created_at >= now() - make_interval(days => %(days)s)) AS output_tokens,
              (SELECT count(*) FROM usage_events
                 WHERE created_at >= now() - make_interval(days => %(days)s)) AS requests
            """,
            p,
        ).fetchone()

        workspaces = conn.execute(
            """
            SELECT w.id::text, w.name, w.created_at,
                   (SELECT email FROM workspace_members WHERE workspace_id = w.id AND role = 'owner' LIMIT 1) AS owner_email,
                   (SELECT count(*) FROM workspace_members WHERE workspace_id = w.id) AS members,
                   (SELECT count(*) FROM documents WHERE workspace_id = w.id)         AS documents,
                   (SELECT count(*) FROM conversations WHERE workspace_id = w.id)     AS conversations,
                   coalesce(u.input_tokens, 0)::bigint  AS input_tokens,
                   coalesce(u.output_tokens, 0)::bigint AS output_tokens,
                   coalesce(u.requests, 0)              AS requests,
                   coalesce(a.all_input, 0)::bigint     AS all_time_input_tokens,
                   coalesce(a.all_output, 0)::bigint    AS all_time_output_tokens,
                   a.last_used
            FROM workspaces w
            LEFT JOIN (
              SELECT workspace_id, sum(input_tokens) AS input_tokens, sum(output_tokens) AS output_tokens, count(*) AS requests
              FROM usage_events WHERE created_at >= now() - make_interval(days => %(days)s)
              GROUP BY workspace_id
            ) u ON u.workspace_id = w.id
            LEFT JOIN (
              SELECT workspace_id, sum(input_tokens) AS all_input, sum(output_tokens) AS all_output, max(created_at) AS last_used
              FROM usage_events GROUP BY workspace_id
            ) a ON a.workspace_id = w.id
            ORDER BY coalesce(u.input_tokens + u.output_tokens, 0) DESC, w.created_at DESC
            """,
            p,
        ).fetchall()

        users = conn.execute(
            """
            SELECT u.id::text, u.email, u.created_at, u.last_sign_in_at,
                   (u.email_confirmed_at IS NOT NULL)                  AS email_confirmed,
                   coalesce(u.raw_app_meta_data->>'provider', 'email') AS provider,
                   u.raw_user_meta_data->>'full_name'                  AS full_name,
                   u.raw_user_meta_data->>'company'                    AS company,
                   coalesce((
                     SELECT json_agg(json_build_object('id', w.id, 'name', w.name, 'role', m.role) ORDER BY w.created_at)
                     FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id
                     WHERE m.user_id = u.id
                   ), '[]'::json) AS workspaces,
                   coalesce(e.input_tokens, 0)::bigint  AS input_tokens,
                   coalesce(e.output_tokens, 0)::bigint AS output_tokens,
                   coalesce(e.requests, 0)              AS requests
            FROM auth.users u
            LEFT JOIN (
              SELECT user_id, sum(input_tokens) AS input_tokens, sum(output_tokens) AS output_tokens, count(*) AS requests
              FROM usage_events WHERE created_at >= now() - make_interval(days => %(days)s)
              GROUP BY user_id
            ) e ON e.user_id = u.id
            ORDER BY u.created_at DESC
            """,
            p,
        ).fetchall()

        series = daily_series(conn, days)

    return {"days": days, "totals": totals, "daily": series, "workspaces": workspaces, "users": users}
