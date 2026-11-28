"""Extract text from PDF, Word and Excel/CSV files.

Each parser returns a list of Sections. A Section is a piece of text plus where it came
from (page / sheet), so answers can cite the exact location.
"""
import io
import math
from dataclasses import dataclass, field

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".xlsx", ".xlsm", ".csv"}


@dataclass
class Section:
    text: str
    location: str  # e.g. "page 3", "sheet Payroll", "document"
    kind: str  # "pdf" | "docx" | "sheet"
    metadata: dict = field(default_factory=dict)


class UnsupportedFileError(ValueError):
    pass


def get_extension(filename: str) -> str:
    dot = filename.rfind(".")
    return filename[dot:].lower() if dot != -1 else ""


def parse_file(filename: str, data: bytes) -> list[Section]:
    ext = get_extension(filename)
    if ext == ".pdf":
        return _parse_pdf(data)
    if ext == ".docx":
        return _parse_docx(data)
    if ext in {".xlsx", ".xlsm"}:
        return _parse_excel(data)
    if ext == ".csv":
        return _parse_csv(data)
    raise UnsupportedFileError(
        f"Unsupported file type '{ext}'. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
    )


def _parse_pdf(data: bytes) -> list[Section]:
    import pdfplumber

    sections: list[Section] = []
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        for i, page in enumerate(pdf.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                sections.append(Section(text=text, location=f"page {i}", kind="pdf", metadata={"page": i}))
    return sections


def _parse_docx(data: bytes) -> list[Section]:
    from docx import Document

    doc = Document(io.BytesIO(data))
    lines: list[str] = []
    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            continue
        style = (para.style.name or "").lower() if para.style is not None else ""
        # Keep headings visible so chunks carry their section context.
        lines.append(f"\n## {text}" if style.startswith("heading") or style == "title" else text)

    for t_index, table in enumerate(doc.tables, start=1):
        lines.append(f"\n## Table {t_index}")
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells]
            if any(cells):
                lines.append(" | ".join(cells))

    text = "\n".join(lines).strip()
    return [Section(text=text, location="document", kind="docx")] if text else []


def _rows_to_text(df) -> str:
    """Turn each spreadsheet row into a self-describing line: 'Col: value; Col2: value'."""
    lines = []
    columns = [str(c).strip() for c in df.columns]
    for row_number, row in enumerate(df.itertuples(index=False), start=2):  # row 1 = header
        parts = []
        for col, value in zip(columns, row, strict=True):
            if value is None or (isinstance(value, float) and math.isnan(value)):
                continue
            sval = str(value).strip()
            if not sval:
                continue
            label = "" if col.startswith("Unnamed:") else f"{col}: "
            parts.append(f"{label}{sval}")
        if parts:
            lines.append(f"Row {row_number}: " + "; ".join(parts))
    return "\n".join(lines)


def _parse_excel(data: bytes) -> list[Section]:
    import pandas as pd

    sheets = pd.read_excel(io.BytesIO(data), sheet_name=None, engine="openpyxl")
    sections = []
    for name, df in sheets.items():
        df = df.dropna(how="all")
        text = _rows_to_text(df)
        if text:
            sections.append(Section(text=text, location=f"sheet {name}", kind="sheet", metadata={"sheet": name}))
    return sections


def _parse_csv(data: bytes) -> list[Section]:
    import pandas as pd

    df = pd.read_csv(io.BytesIO(data)).dropna(how="all")
    text = _rows_to_text(df)
    return [Section(text=text, location="sheet csv", kind="sheet", metadata={"sheet": "csv"})] if text else []
