"""Simple in-memory sliding-window rate limiter (per user, per action).

Good for a single instance. With several instances, move this to Redis.
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, status

_hits: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()


def check_rate(key: str, limit_per_minute: int) -> None:
    now = time.monotonic()
    with _lock:
        q = _hits[key]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= limit_per_minute:
            retry = int(60 - (now - q[0])) + 1
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                f"Too many requests. Try again in {retry} seconds.",
                headers={"Retry-After": str(retry)},
            )
        q.append(now)
