"""The ONLY place where document text leaves the backend: the top-k retrieved chunks
(PII-masked) are sent to Groq to write the final answer."""
import logging
import re
from collections.abc import Iterator
from functools import lru_cache

from app.config import get_settings
from app.generation.prompts import (
    REWRITE_PROMPT,
    SYSTEM_PROMPT,
    build_context_prompt,
    history_messages,
)

log = logging.getLogger("pocrag.llm")


class LLMNotConfiguredError(RuntimeError):
    pass


@lru_cache
def _client():
    from groq import Groq

    key = get_settings().groq_api_key
    if not key:
        raise LLMNotConfiguredError("GROQ_API_KEY is not set")
    return Groq(api_key=key)


def clean_answer(text: str) -> str:
    """Some models cite as 【1】 or [1†L3]; normalise to [1]."""
    text = re.sub(r"【(\d+)[^】]*】", r"[\1]", text)
    text = re.sub(r"\[(\d+)†[^\]]*\]", r"[\1]", text)
    return text.strip()


def _reasoning_kwargs(model: str, effort: str) -> dict:
    """gpt-oss models "think" before answering; those tokens are billed as output.
    Low effort is plenty for RAG summarising and cuts cost/latency. Other models reject the param."""
    return {"reasoning_effort": effort} if effort and model.startswith("openai/gpt-oss") else {}


def rewrite_question(question: str, history: list[dict], on_usage=None) -> str:
    """Turn a follow-up ("what about for interns?") into a standalone search query.
    `on_usage(model, usage)` is called with the token usage of the LLM call."""
    if not history:
        return question
    try:
        convo = "\n".join(f"{m['role']}: {m['content'][:600]}" for m in history[-6:])
        model = get_settings().groq_fast_model
        resp = _client().chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": REWRITE_PROMPT},
                {"role": "user", "content": f"Conversation:\n{convo}\n\nLatest message: {question}"},
            ],
            temperature=0,
            max_tokens=400,
            **_reasoning_kwargs(model, "low"),
        )
        if on_usage:
            on_usage(model, resp.usage)
        rewritten = (resp.choices[0].message.content or "").strip().strip('"')
        return rewritten or question
    except Exception:
        log.warning("Question rewrite failed; using original question", exc_info=True)
        return question


def stream_answer(
    question: str, contexts: list[tuple[int, str, str, str]], history: list[dict], usage_out: dict | None = None
) -> Iterator[str]:
    """Yields text deltas. Groq sends token usage on the final chunk; it is stored in
    usage_out["usage"] (absent if the stream is cut short)."""
    model = get_settings().groq_model
    if usage_out is not None:
        usage_out["model"] = model
    stream = _client().chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            *history_messages(history),
            {"role": "user", "content": build_context_prompt(question, contexts)},
        ],
        temperature=0.1,
        max_tokens=2048,
        stream=True,
        **_reasoning_kwargs(model, get_settings().groq_reasoning_effort),
    )
    for chunk in stream:
        usage = getattr(chunk, "usage", None) or getattr(getattr(chunk, "x_groq", None), "usage", None)
        if usage is not None and usage_out is not None:
            usage_out["usage"] = usage
        if chunk.choices and chunk.choices[0].delta and chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content
