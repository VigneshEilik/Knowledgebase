"""Local embeddings with fastembed (ONNX, no PyTorch). Runs on the backend server —
document text is NOT sent to any embedding API."""
import threading

from app.config import get_settings

_model = None
_lock = threading.Lock()


def get_model():
    global _model
    if _model is None:
        with _lock:
            if _model is None:
                from fastembed import TextEmbedding

                s = get_settings()
                # threads=1 keeps ONNX Runtime's memory small (Render free plan: 512 MB)
                _model = TextEmbedding(
                    model_name=s.embedding_model, cache_dir=s.fastembed_cache_dir, threads=s.embedding_threads
                )
    return _model


def embed_passages(texts: list[str]) -> list[list[float]]:
    batch = get_settings().embedding_batch_size
    vectors = [v.tolist() for v in get_model().passage_embed(texts, batch_size=batch)]
    expected = get_settings().embedding_dim
    if vectors and len(vectors[0]) != expected:
        raise RuntimeError(
            f"Embedding size {len(vectors[0])} != EMBEDDING_DIM {expected}. "
            "Update EMBEDDING_DIM and the vector(...) size in sql/schema.sql."
        )
    return vectors


def embed_query(text: str) -> list[float]:
    return next(iter(get_model().query_embed(text))).tolist()
