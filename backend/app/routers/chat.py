"""Streaming chat (Server-Sent Events).

Events: `meta` {conversation_id, title}  ->  `delta` {text} (many)  ->  `done` {message_id, answer, sources}
        or `error` {detail}
"""
import json
import logging
import re
import uuid
from types import SimpleNamespace

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from app.config import get_settings
from app.generation.groq_client import clean_answer, rewrite_question, stream_answer
from app.generation.redactor import redact
from app.models.schemas import ChatRequest
from app.ratelimit import check_rate
from app.repositories import conversations as conv_repo
from app.repositories import documents as doc_repo
from app.repositories import usage as usage_repo
from app.retrieval.retriever import retrieve
from app.workspace import WorkspaceCtx, get_ctx

router = APIRouter(prefix="/chat", tags=["chat"])
log = logging.getLogger("pocrag.chat")

_NOT_FOUND = "I couldn't find anything relevant in the documents you have access to. Try rephrasing, or upload the document that covers this."
_NO_DOCS = "There are no documents in this workspace yet. Upload some on the **Documents** page and I'll answer questions about them."


def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, default=str)}\n\n"


def _title(question: str) -> str:
    q = " ".join(question.split())
    return q if len(q) <= 60 else q[:57].rsplit(" ", 1)[0] + "…"


@router.post("/stream")
def chat_stream(body: ChatRequest, ctx: WorkspaceCtx = Depends(get_ctx)):
    settings = get_settings()
    check_rate(f"chat:{ctx.user.id}", settings.chat_rate_per_minute)
    question = body.question.strip()

    if body.conversation_id:
        try:
            uuid.UUID(body.conversation_id)
        except ValueError as exc:
            raise HTTPException(400, "Invalid conversation id") from exc
        conv = conv_repo.get_conversation(ctx, body.conversation_id)
        if conv is None:
            raise HTTPException(404, "Conversation not found")
    else:
        conv = conv_repo.create_conversation(ctx, _title(question))

    history = conv_repo.recent_messages(conv["id"], settings.history_turns)
    conv_repo.add_message(conv["id"], "user", question)

    def track(kind: str, model: str, usage) -> None:
        usage_repo.record(ctx.workspace_id, ctx.user.id, conv["id"], kind, model, usage)

    def events():
        parts: list[str] = []
        sources: list[dict] = []
        saved = False
        answer_usage: dict = {}
        prompt_chars = 0
        try:
            yield _sse("meta", {"conversation_id": conv["id"], "title": conv["title"]})

            search_query = rewrite_question(question, history, on_usage=lambda m, u: track("rewrite", m, u))
            chunks = retrieve(ctx, search_query, settings.top_k)
            if not chunks:
                answer = _NO_DOCS if doc_repo.count_ready(ctx) == 0 else _NOT_FOUND
                msg_id = conv_repo.add_message(conv["id"], "assistant", answer)
                saved = True
                yield _sse("delta", {"text": answer})
                yield _sse("done", {"message_id": msg_id, "answer": answer, "sources": []})
                return

            contexts = []
            for n, c in enumerate(chunks, start=1):
                text = redact(c.content) if settings.redact_pii else c.content
                contexts.append((n, c.filename, c.location, text))
                sources.append({
                    "n": n, "document_id": c.document_id, "filename": c.filename, "location": c.location,
                    "snippet": text[:400] + ("…" if len(text) > 400 else ""), "score": c.score,
                })

            prompt_chars = sum(len(t) for *_, t in contexts) + sum(len(m["content"]) for m in history) + len(question)
            for delta in stream_answer(question, contexts, history, usage_out=answer_usage):
                parts.append(delta)
                yield _sse("delta", {"text": delta})
            if "usage" in answer_usage:
                track("answer", answer_usage["model"], answer_usage["usage"])
                answer_usage["recorded"] = True

            answer = clean_answer("".join(parts))
            cited = {int(n) for n in re.findall(r"\[(\d+)\]", answer)}
            used = [s for s in sources if s["n"] in cited]
            msg_id = conv_repo.add_message(conv["id"], "assistant", answer, used)
            saved = True
            yield _sse("done", {"message_id": msg_id, "answer": answer, "sources": used})
        except Exception as exc:
            log.exception("Chat failed")
            status = getattr(exc, "status_code", None)
            detail = (
                "The AI service is busy (rate limit). Please retry in a moment."
                if status == 429
                else "Something went wrong while generating the answer. Please try again."
            )
            yield _sse("error", {"detail": detail})
        finally:
            # Client pressed "Stop" or disconnected mid-answer: keep what was generated.
            if not saved and parts:
                try:
                    conv_repo.add_message(conv["id"], "assistant", clean_answer("".join(parts)) + "\n\n*(stopped)*", sources)
                except Exception:
                    log.exception("Could not save partial answer")
            # Stream cut before Groq's final usage chunk: record an estimate (~4 chars per token).
            if "model" in answer_usage and not answer_usage.get("recorded") and parts:
                track("answer", answer_usage["model"], SimpleNamespace(
                    prompt_tokens=prompt_chars // 4 + 300,  # + system prompt
                    completion_tokens=len("".join(parts)) // 4,
                    completion_tokens_details=None,
                ))

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
