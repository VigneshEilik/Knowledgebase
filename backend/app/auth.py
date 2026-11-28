"""Verifies the Supabase access token sent by the frontend and returns the current user.

The token is validated by asking Supabase Auth (`/auth/v1/user`). This works with both
legacy (HS256) and new asymmetric JWT signing keys, so no JWT secret is needed here.
Results are cached briefly to avoid one network call per request.
"""
import threading
import time
from dataclasses import dataclass

import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import get_settings

_bearer = HTTPBearer(auto_error=False)
_CACHE_TTL_SECONDS = 60
_cache: dict[str, tuple[float, "User"]] = {}
_cache_lock = threading.Lock()


@dataclass(frozen=True)
class User:
    id: str
    email: str


def get_current_user(creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> User:
    if creds is None or not creds.credentials:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")

    token = creds.credentials
    now = time.time()
    with _cache_lock:
        hit = _cache.get(token)
    if hit and hit[0] > now:
        return hit[1]

    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "Auth is not configured on the server")

    try:
        resp = httpx.get(
            f"{settings.supabase_url.rstrip('/')}/auth/v1/user",
            headers={"apikey": settings.supabase_anon_key, "Authorization": f"Bearer {token}"},
            timeout=10,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Auth service unreachable") from exc

    if resp.status_code != 200:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")

    data = resp.json()
    email = (data.get("email") or "").lower()
    user = User(id=data["id"], email=email)

    with _cache_lock:
        if len(_cache) > 1000:
            _cache.clear()
        _cache[token] = (now + _CACHE_TTL_SECONDS, user)
    return user
