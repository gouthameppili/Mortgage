"""Knowledge retriever tests (Phase 5) — hermetic, no live Ollama.

Uses a temporary Chroma directory and a deterministic fake embedding function
so retrieval, metadata mapping and safe degradation are verified without any
external service.
"""

from __future__ import annotations

import chromadb
import pytest

from app.config import settings
from app.services import knowledge


class FakeEmbeddings:
    """Deterministic embedding: hash-bucket vector (stable per text)."""

    def embed_query(self, text: str) -> list[float]:
        return self._embed(text)

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._embed(text) for text in texts]

    @staticmethod
    def _embed(text: str) -> list[float]:
        vector = [0.0] * 8
        for index, char in enumerate(text.encode("utf-8")):
            vector[index % 8] += char / 255.0
        return vector


@pytest.fixture()
def temp_store(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "chroma_dir", tmp_path)
    monkeypatch.setattr(settings, "copilot_retrieval_max_distance", None)
    monkeypatch.setattr(knowledge, "_get_embeddings", lambda: FakeEmbeddings())
    knowledge.reset_cache()
    yield tmp_path
    knowledge.reset_cache()


def seed_collection(chunks: list[dict]) -> None:
    client = chromadb.PersistentClient(path=str(settings.chroma_dir))
    collection = client.get_or_create_collection(settings.chroma_collection_name)
    collection.upsert(
        ids=[chunk["id"] for chunk in chunks],
        embeddings=[FakeEmbeddings._embed(chunk["document"]) for chunk in chunks],
        documents=[chunk["document"] for chunk in chunks],
        metadatas=[chunk["metadata"] for chunk in chunks],
    )


def test_retrieve_returns_passages_with_citation_metadata(temp_store):
    seed_collection(
        [
            {
                "id": "kb-1",
                "document": "LTV (loan-to-value ratio)\n\nThe loan-to-value ratio compares the loan amount with the property value.",
                "metadata": {
                    "title": "Mortgage Glossary",
                    "document_name": "03-mortgage-glossary.md",
                    "section": "LTV (loan-to-value ratio)",
                    "reference": "Haven mortgage reference - educational summary v1.0",
                },
            },
            {
                "id": "kb-2",
                "document": "Stage 2 - Document collection\n\nThe applicant uploads the mandatory documents.",
                "metadata": {
                    "title": "Home Loan Process",
                    "document_name": "01-home-loan-process.md",
                    "section": "Stage 2 - Document collection",
                    "reference": "Haven mortgage reference - educational summary v1.0",
                },
            },
        ]
    )
    passages = knowledge.retrieve_knowledge("loan to value ratio", k=2)
    assert len(passages) == 2
    # The fake embedding is not semantic; assert on the returned set instead
    # of the ranking (retrieval quality itself is measured by the live evals).
    glossary = next(p for p in passages if p.title == "Mortgage Glossary")
    process = next(p for p in passages if p.title == "Home Loan Process")
    assert "loan-to-value" in glossary.text
    assert glossary.document_name == "03-mortgage-glossary.md"
    assert glossary.section == "LTV (loan-to-value ratio)"
    assert glossary.reference.startswith("Haven mortgage reference")
    assert "mandatory documents" in process.text


def test_retrieve_respects_k(temp_store):
    seed_collection(
        [
            {"id": f"kb-{i}", "document": f"Chunk {i} about mortgage documents {i}", "metadata": {"title": f"T{i}"}}
            for i in range(5)
        ]
    )
    passages = knowledge.retrieve_knowledge("mortgage documents", k=3)
    assert len(passages) == 3


def test_retrieve_on_an_empty_store_returns_nothing(temp_store):
    assert knowledge.retrieve_knowledge("what is LTV?") == []
    assert knowledge.collection_count() == 0


def test_retrieve_with_an_empty_query_returns_nothing(temp_store):
    assert knowledge.retrieve_knowledge("   ") == []


def test_retrieve_degrades_safely_when_the_store_is_unavailable(monkeypatch, tmp_path):
    # Point at a directory that cannot be a valid store: retrieval must return
    # [] instead of raising.
    broken = tmp_path / "not-a-store"
    broken.write_text("not a chroma store", encoding="utf-8")
    monkeypatch.setattr(settings, "chroma_dir", broken)
    knowledge.reset_cache()
    try:
        assert knowledge.retrieve_knowledge("what is LTV?") == []
    finally:
        knowledge.reset_cache()
