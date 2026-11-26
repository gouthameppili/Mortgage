"""Chroma-backed retriever over the approved mortgage knowledge base.

The knowledge base holds general, approved educational material only (stages,
documents, terminology, valuation, assessment, FAQs). The retriever embeds the
query with the approved Ollama embedding model (nomic-embed-text) and returns
the closest passages with their source metadata for citation. Applicant data
never enters this store and the retriever never touches Prisma/SQLite.

Failures are reported as an empty result set (the copilot then answers from
application context alone or refuses with MISSING_INFORMATION) — retrieval
problems must never crash the service.
"""

from __future__ import annotations

import logging
import threading

from pydantic import BaseModel

from app.config import settings

logger = logging.getLogger("haven-ai.knowledge")


class KnowledgePassage(BaseModel):
    """One retrieved knowledge-base chunk plus its citation metadata."""

    text: str
    title: str
    document_name: str | None = None
    section: str | None = None
    reference: str | None = None
    distance: float | None = None


_lock = threading.Lock()
_client = None
_collection = None
_embeddings = None


def _get_embeddings():
    global _embeddings
    with _lock:
        if _embeddings is None:
            from langchain_ollama import OllamaEmbeddings

            _embeddings = OllamaEmbeddings(
                model=settings.embedding_model, base_url=settings.ollama_base_url
            )
        return _embeddings


def _get_collection():
    """Lazily open the persistent collection. Returns None when the store is
    not usable (missing directory / corrupt store) so callers degrade safely."""
    global _client, _collection
    with _lock:
        if _collection is not None:
            return _collection
        try:
            import chromadb

            if _client is None:
                _client = chromadb.PersistentClient(path=str(settings.chroma_dir))
            _collection = _client.get_or_create_collection(settings.chroma_collection_name)
        except Exception as exc:  # noqa: BLE001 - retrieval must degrade safely
            logger.warning("Chroma collection unavailable: %s", type(exc).__name__)
            return None
        return _collection


def reset_cache() -> None:
    """Forget cached singletons (used after (re)ingestion and in tests)."""
    global _client, _collection, _embeddings
    with _lock:
        _client = None
        _collection = None
        _embeddings = None


def collection_count() -> int | None:
    """Number of chunks in the knowledge collection (None when unavailable)."""
    collection = _get_collection()
    if collection is None:
        return None
    try:
        return collection.count()
    except Exception:  # noqa: BLE001
        return None


def retrieve_knowledge(query_text: str, k: int | None = None) -> list[KnowledgePassage]:
    """Return up to k passages relevant to the query, best first."""
    k = k if k is not None else settings.copilot_retrieval_k
    k = max(1, min(int(k), 10))
    query = (query_text or "").strip()
    if not query:
        return []

    collection = _get_collection()
    if collection is None:
        return []
    try:
        count = collection.count()
        if not count:
            logger.info("knowledge collection is empty; skipping retrieval")
            return []
        vector = _get_embeddings().embed_query(query)
        result = collection.query(
            query_embeddings=[vector],
            n_results=min(k, count),
            include=["documents", "metadatas", "distances"],
        )
    except Exception as exc:  # noqa: BLE001 - retrieval must degrade safely
        logger.warning("knowledge retrieval failed: %s", type(exc).__name__)
        return []

    documents = (result.get("documents") or [[]])[0]
    metadatas = (result.get("metadatas") or [[]])[0]
    distances = (result.get("distances") or [[]])[0]
    passages: list[KnowledgePassage] = []
    max_distance = getattr(settings, "copilot_retrieval_max_distance", 0.95)
    for index, text in enumerate(documents):
        dist = distances[index] if index < len(distances) else None
        if max_distance is not None and dist is not None and dist > max_distance:
            continue
        metadata = metadatas[index] if index < len(metadatas) else {}
        passages.append(
            KnowledgePassage(
                text=str(text or ""),
                title=str((metadata or {}).get("title") or "Mortgage knowledge base"),
                document_name=(metadata or {}).get("document_name"),
                section=(metadata or {}).get("section"),
                reference=(metadata or {}).get("reference"),
                distance=dist,
            )
        )
    return passages
