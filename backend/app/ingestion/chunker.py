"""Split sections into overlapping chunks.

Recursive character splitter: tries to break on paragraphs, then lines, then sentences,
then words. Spreadsheet sections split on row boundaries with no overlap, so a row is
never cut in half.
"""
from dataclasses import dataclass, field

from app.ingestion.parsers import Section

_SEPARATORS = ["\n\n", "\n", ". ", " ", ""]


@dataclass
class Chunk:
    index: int
    content: str  # text stored, keyword-searched and sent to the LLM
    embed_text: str  # content + source prefix (contextual chunking) used for the embedding
    location: str
    metadata: dict = field(default_factory=dict)


def _split(text: str, size: int, separators: list[str]) -> list[str]:
    if len(text) <= size:
        return [text]
    sep, rest = separators[0], separators[1:]
    if sep == "":
        return [text[i : i + size] for i in range(0, len(text), size)]
    parts = text.split(sep)
    out: list[str] = []
    for i, part in enumerate(parts):
        piece = part + (sep if i < len(parts) - 1 else "")
        if len(piece) <= size:
            out.append(piece)
        else:
            out.extend(_split(piece, size, rest))
    return out


def _merge(pieces: list[str], size: int, overlap: int) -> list[str]:
    chunks: list[str] = []
    current = ""
    for piece in pieces:
        if current and len(current) + len(piece) > size:
            chunks.append(current.strip())
            if overlap > 0:
                tail = current[-overlap:]
                space = tail.find(" ")
                current = tail[space + 1 :] if space != -1 else tail
            else:
                current = ""
        current += piece
    if current.strip():
        chunks.append(current.strip())
    return [c for c in chunks if c]


def split_text(text: str, size: int, overlap: int) -> list[str]:
    text = text.strip()
    if not text:
        return []
    if len(text) <= size:
        return [text]
    return _merge(_split(text, size, _SEPARATORS), size, overlap)


def build_chunks(filename: str, sections: list[Section], size: int, overlap: int) -> list[Chunk]:
    chunks: list[Chunk] = []
    for section in sections:
        section_overlap = 0 if section.kind == "sheet" else overlap
        for piece in split_text(section.text, size, section_overlap):
            chunks.append(
                Chunk(
                    index=len(chunks),
                    content=piece,
                    embed_text=f"Source: {filename} ({section.location})\n{piece}",
                    location=section.location,
                    metadata={**section.metadata, "location": section.location},
                )
            )
    return chunks
