"""Postgres connection pool (Supabase)."""
import threading

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.config import get_settings

_pool: ConnectionPool | None = None
_lock = threading.Lock()


def get_pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        with _lock:
            if _pool is None:
                url = get_settings().database_url
                if not url:
                    raise RuntimeError("DATABASE_URL is not set")
                _pool = ConnectionPool(
                    url,
                    min_size=1,
                    max_size=5,
                    # prepare_threshold=None: required for Supabase's transaction pooler (port 6543)
                    kwargs={"prepare_threshold": None, "row_factory": dict_row},
                    open=True,
                )
    return _pool


def close_pool() -> None:
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None
