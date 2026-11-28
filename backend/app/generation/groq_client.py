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


def rewrite_question(question: str, history: list[dict]) -> str:
    """Turn a follow-up ("what about for interns?") into a standalone search query."""
    if not history:
        return question
    try:
        convo = "\n".join(f"{m['role']}: {m['content'][:600]}" for m in history[-6:])
        resp = _client().chat.completions.create(
            model=get_settings().groq_fast_model,
            messages=[
                {"role": "system", "content": REWRITE_PROMPT},
                {"role": "user", "content": f"Conversation:\n{convo}\n\nLatest message: {question}"},
            ],
            temperature=0,
            max_tokens=300,
        )
        rewritten = (resp.choices[0].message.content or "").strip().strip('"')
        return rewritten or question
    except Exception:
        log.warning("Question rewrite failed; using original question", exc_info=True)
        return question


def stream_answer(
    question: str, contexts: list[tuple[int, str, str, str]], history: list[dict]
) -> Iterator[str]:
    stream = _client().chat.completions.create(
        model=get_settings().groq_model,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            *history_messages(history),
            {"role": "user", "content": build_context_prompt(question, contexts)},
        ],
        temperature=0.1,
        max_tokens=2048,
        stream=True,
    )
    for chunk in stream:
        if chunk.choices and chunk.choices[0].delta and chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content
