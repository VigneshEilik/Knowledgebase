"""Offline tests: parsing, chunking and redaction (no DB, no Groq, no model download)."""
import io

import pandas as pd
from docx import Document

from app.generation.redactor import redact
from app.ingestion.chunker import build_chunks, split_text
from app.ingestion.parsers import parse_file


def test_split_text_respects_size_and_overlap():
    text = " ".join(f"Sentence number {i} about the leave policy." for i in range(200))
    chunks = split_text(text, size=300, overlap=50)
    assert len(chunks) > 1
    assert all(len(c) <= 350 for c in chunks)
    assert "".join(chunks).count("Sentence number 199") >= 1


def test_short_text_is_single_chunk():
    assert split_text("hello world", 100, 10) == ["hello world"]
    assert split_text("   ", 100, 10) == []


def test_excel_rows_become_sentences_and_are_not_split():
    buf = io.BytesIO()
    df = pd.DataFrame({"Employee": [f"E{i}" for i in range(100)], "Leave days": list(range(100))})
    with pd.ExcelWriter(buf, engine="openpyxl") as w:
        df.to_excel(w, sheet_name="Leaves", index=False)
    sections = parse_file("leaves.xlsx", buf.getvalue())
    assert sections[0].location == "sheet Leaves"
    assert "Row 2: Employee: E0; Leave days: 0" in sections[0].text

    chunks = build_chunks("leaves.xlsx", sections, size=300, overlap=50)
    assert len(chunks) > 1
    for c in chunks:
        assert all(line.startswith("Row ") for line in c.content.splitlines())
    assert chunks[0].embed_text.startswith("Source: leaves.xlsx (sheet Leaves)")


def test_docx_headings_and_tables():
    doc = Document()
    doc.add_heading("Leave Policy", level=1)
    doc.add_paragraph("Employees get 24 days of paid leave.")
    table = doc.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text = "Grade A"
    table.rows[0].cells[1].text = "30 days"
    buf = io.BytesIO()
    doc.save(buf)
    text = parse_file("policy.docx", buf.getvalue())[0].text
    assert "## Leave Policy" in text
    assert "Grade A | 30 days" in text


def test_redaction():
    out = redact("Mail ravi@example.com, call +91 98765 43210 or 9876543210, PAN ABCDE1234F, salary 1250000")
    assert "ravi@example.com" not in out and "[EMAIL]" in out
    assert "98765" not in out and "[PHONE]" in out
    assert "[PAN]" in out
    assert "1250000" in out  # ordinary amounts are kept
