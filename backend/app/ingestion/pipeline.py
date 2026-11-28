"""parse -> chunk -> embed -> store. Runs in the background after the upload request returns."""
import gc
import logging
import threading

from app.config import get_settings
from app.ingestion.chunker import build_chunks
from app.ingestion.parsers import UnsupportedFileError, get_extension, parse_file
from app.repositories import documents as doc_repo
from app.retrieval.embedder import embed_passages

log = logging.getLogger("pocrag.ingestion")

_index_lock = threading.Lock()

_MAGIC = {".pdf": b"%PDF", ".docx": b"PK", ".xlsx": b"PK", ".xlsm": b"PK"}


class EmptyDocumentError(ValueError):
    pass


def validate_file(filename: str, data: bytes) -> None:
    """Cheap check that the content matches the extension (rejects renamed/corrupt files early)."""
    magic = _MAGIC.get(get_extension(filename))
    if magic and not data.startswith(magic):
        raise UnsupportedFileError("The file content does not match its extension, or the file is corrupted.")


def process_document(document_id: str, filename: str, data: bytes) -> None:
    # Index one document at a time: several uploads in parallel can exceed the memory of
    # small instances (Render free = 512 MB) and crash the server. Others wait their turn.
    with _index_lock:
        _process(document_id, filename, data)
        del data
        gc.collect()


def _process(document_id: str, filename: str, data: bytes) -> None:
    settings = get_settings()
    try:
        sections = parse_file(filename, data)
        chunks = build_chunks(filename, sections, settings.chunk_size, settings.chunk_overlap)
        del sections
        if not chunks:
            raise EmptyDocumentError(
                "No text found. Scanned/image-only PDFs need OCR, which is not supported yet."
            )
        vectors = embed_passages([c.embed_text for c in chunks])
        doc_repo.store_chunks(document_id, chunks, vectors)
        log.info("Indexed %s (%d chunks)", filename, len(chunks))
    except (UnsupportedFileError, EmptyDocumentError) as exc:
        doc_repo.mark_failed(document_id, str(exc))
    except Exception:
        log.exception("Failed to process %s", filename)
        doc_repo.mark_failed(
            document_id, "Could not read this file. It may be corrupted or password-protected."
        )
