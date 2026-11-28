import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.db import close_pool
from app.routers import account, admin, chat, conversations, documents, workspace

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("pocrag")


def _startup_tasks() -> None:
    try:
        from app.repositories.documents import fail_interrupted

        n = fail_interrupted()
        if n:
            log.warning("Marked %d interrupted document(s) as failed", n)
    except Exception:
        log.exception("Startup DB check failed")
    try:
        from app.retrieval.embedder import get_model

        get_model()
        log.info("Embedding model loaded")
    except Exception:  # don't crash the server; it will retry on first use
        log.exception("Embedding model warm-up failed")


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Run in the background so the port opens fast (Render health checks).
    threading.Thread(target=_startup_tasks, daemon=True).start()
    yield
    close_pool()


app = FastAPI(title="Knowledge Assistant API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-Workspace-Id"],
)

app.include_router(account.router)
app.include_router(workspace.router)
app.include_router(documents.router)
app.include_router(conversations.router)
app.include_router(chat.router)
app.include_router(admin.router)


@app.get("/health")
def health():
    return {"status": "ok"}
