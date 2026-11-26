"""Verify the re-ingested Chroma collection for the Phase 5 acceptance pass."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ai-service"))
from app.config import settings  # noqa: E402
import chromadb  # noqa: E402

client = chromadb.PersistentClient(path=str(settings.chroma_dir))
collection = client.get_or_create_collection(settings.chroma_collection_name)
count = collection.count()
metas = collection.get(include=["metadatas"])["metadatas"]
docs = sorted({m["document_name"] for m in metas})
print(f"count={count} documents={len(docs)}")
for d in docs:
    print(" -", d)
