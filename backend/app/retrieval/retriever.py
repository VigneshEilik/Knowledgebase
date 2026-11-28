"""Hybrid retrieval: vector search + keyword search, merged with Reciprocal Rank Fusion.

Vector search finds chunks with similar *meaning*; keyword search catches exact terms
(employee IDs, policy numbers, product codes) that embeddings often miss.
"""
from dataclasses import dataclass

from app.repositories.documents import keyword_search, metadata_location, vector_search
from app.retrieval.embedder import embed_query
from app.workspace import WorkspaceCtx

_RRF_K = 60
_MIN_SIMILARITY = 0.35  # vector-only hits below this are treated as irrelevant


@dataclass
class RetrievedChunk:
    chunk_id: int
    document_id: str
    filename: str
    content: str
    location: str
    score: float


def retrieve(ctx: WorkspaceCtx, question: str, top_k: int) -> list[RetrievedChunk]:
    candidates = top_k * 4
    vec_hits = vector_search(ctx, embed_query(question), candidates)
    kw_hits = keyword_search(ctx, question, candidates)

    scores: dict[int, float] = {}
    rows: dict[int, dict] = {}
    keyword_ids = {r["id"] for r in kw_hits}

    for rank, row in enumerate(vec_hits):
        if row["similarity"] < _MIN_SIMILARITY and row["id"] not in keyword_ids:
            continue
        scores[row["id"]] = scores.get(row["id"], 0.0) + 1.0 / (_RRF_K + rank + 1)
        rows[row["id"]] = row
    for rank, row in enumerate(kw_hits):
        scores[row["id"]] = scores.get(row["id"], 0.0) + 1.0 / (_RRF_K + rank + 1)
        rows.setdefault(row["id"], row)

    best = sorted(scores, key=scores.get, reverse=True)[:top_k]
    return [
        RetrievedChunk(
            chunk_id=cid,
            document_id=rows[cid]["document_id"],
            filename=rows[cid]["filename"],
            content=rows[cid]["content"],
            location=metadata_location(rows[cid]["metadata"]),
            score=round(scores[cid], 5),
        )
        for cid in best
    ]
