"""Mask common sensitive values before text is sent to the cloud LLM (Groq).

Regex-based, so it is a safety net, not a guarantee. Enterprise setups use NER-based
PII detection (e.g. Microsoft Presidio) on top of this.
"""
import re

_PATTERNS: list[tuple[str, re.Pattern]] = [
    ("EMAIL", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")),
    ("PAN", re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b")),
    ("CARD", re.compile(r"\b(?:\d[ -]?){15,18}\d\b")),
    ("AADHAAR", re.compile(r"\b\d{4}[ -]?\d{4}[ -]?\d{4}\b")),
    ("IFSC", re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b")),
    # International (+CC ...) or Indian 10-digit mobile; plain amounts like 1250000 are left alone.
    ("PHONE", re.compile(r"(?<![\w+])(?:\+\d{1,3}[ -]?\d[\d -]{6,12}\d|(?:0|91[ -]?)?[6-9]\d{4}[ -]?\d{5})(?!\w)")),
    ("ACCOUNT", re.compile(r"\b\d{9,18}\b")),
]


def redact(text: str) -> str:
    for label, pattern in _PATTERNS:
        text = pattern.sub(f"[{label}]", text)
    return text
