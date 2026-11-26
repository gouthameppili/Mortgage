"""Ingest the approved mortgage knowledge base into the embedded Chroma store.

Reads the markdown references under
haven_synthetic_dataset/knowledge-base/mortgage-reference/, splits each
document into heading-based sections (paragraph-fallback for long sections),
embeds them with the approved Ollama embedding model (nomic-embed-text) and
upserts them into the configured Chroma collection with source metadata
(title, document_name, section, reference) for citation in copilot answers.

The knowledge base contains general educational material only. It must never
contain applicant data, invented policy figures, rates or legal requirements.

Run (from the project root, with the AI-service venv):
    python ai-service/scripts/ingest_knowledge.py [--reset] [--kb-dir PATH]

`--reset` deletes and recreates the collection first so a re-run always
produces exactly the content of the current knowledge-base directory.
"""

from __future__ import annotations

import argparse
import hashlib
import logging
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT_ROOT / "ai-service"))

from app.config import settings  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("haven-ai.ingest")

DEFAULT_KB_DIR = (
    PROJECT_ROOT / "haven_synthetic_dataset" / "knowledge-base" / "mortgage-reference"
)

MAX_CHUNK_CHARS = 1200
MIN_CHUNK_CHARS = 60


def parse_markdown(path: Path) -> tuple[str, str | None, list[tuple[str, str]]]:
    """Return (title, reference, [(section_heading, section_body), ...])."""
    text = path.read_text(encoding="utf-8")
    lines = text.splitlines()

    title = path.stem.replace("-", " ").title()
    reference: str | None = None
    body_start = 0
    for index, line in enumerate(lines):
        stripped = line.strip()
        if stripped.startswith("# ") and not stripped.startswith("## "):
            title = stripped[2:].strip()
            body_start = index + 1
        elif stripped.startswith("Reference:"):
            reference = stripped
            body_start = max(body_start, index + 1)
            break

    sections: list[tuple[str, str]] = []
    current_heading = title
    current_lines: list[str] = []
    for line in lines[body_start:]:
        if line.startswith("## "):
            if current_lines:
                sections.append((current_heading, "\n".join(current_lines).strip()))
            current_heading = line[3:].strip()
            current_lines = []
        else:
            current_lines.append(line)
    if current_lines:
        sections.append((current_heading, "\n".join(current_lines).strip()))
    return title, reference, sections


def split_long_section(heading: str, body: str) -> list[str]:
    """Split an over-long section into paragraph-bounded chunks."""
    if len(body) <= MAX_CHUNK_CHARS:
        return [body]
    chunks: list[str] = []
    current: list[str] = []
    length = 0
    for paragraph in body.split("\n\n"):
        if current and length + len(paragraph) > MAX_CHUNK_CHARS:
            chunks.append("\n\n".join(current))
            current, length = [], 0
        current.append(paragraph)
        length += len(paragraph)
    if current:
        chunks.append("\n\n".join(current))
    return [chunk for chunk in chunks if len(chunk.strip()) >= MIN_CHUNK_CHARS] or [body[:MAX_CHUNK_CHARS]]


def chunk_id(document_name: str, section: str, index: int) -> str:
    digest = hashlib.sha1(f"{document_name}::{section}::{index}".encode("utf-8")).hexdigest()
    return f"kb-{digest[:24]}"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kb-dir", type=Path, default=DEFAULT_KB_DIR)
    parser.add_argument("--reset", action="store_true", help="Recreate the collection from scratch")
    args = parser.parse_args()

    markdown_files = sorted(
        path for path in args.kb_dir.glob("*.md") if path.name != "README.md"
    )
    if not markdown_files:
        logger.error("No markdown files found in %s", args.kb_dir)
        return 1

    import chromadb
    from langchain_ollama import OllamaEmbeddings

    embeddings = OllamaEmbeddings(
        model=settings.embedding_model, base_url=settings.ollama_base_url
    )
    client = chromadb.PersistentClient(path=str(settings.chroma_dir))

    if args.reset:
        try:
            client.delete_collection(settings.chroma_collection_name)
            logger.info("Deleted existing collection %s", settings.chroma_collection_name)
        except Exception:  # noqa: BLE001 - deleting a missing collection is fine
            pass

    collection = client.get_or_create_collection(settings.chroma_collection_name)

    ids: list[str] = []
    documents: list[str] = []
    metadatas: list[dict] = []
    for path in markdown_files:
        title, reference, sections = parse_markdown(path)
        for section_heading, body in sections:
            if len(body.strip()) < MIN_CHUNK_CHARS:
                continue
            for index, chunk in enumerate(split_long_section(section_heading, body)):
                ids.append(chunk_id(path.name, section_heading, index))
                documents.append(f"{section_heading}\n\n{chunk}")
                metadatas.append(
                    {
                        "title": title,
                        "document_name": path.name,
                        "section": section_heading,
                        "reference": reference or f"{title} (educational summary)",
                    }
                )

    if not ids:
        logger.error("No usable sections were parsed from %s", args.kb_dir)
        return 1

    vectors = embeddings.embed_documents(documents)
    collection.upsert(ids=ids, embeddings=vectors, documents=documents, metadatas=metadatas)
    logger.info(
        "Ingested %d chunks from %d documents into collection '%s' (%s)",
        len(ids),
        len(markdown_files),
        settings.chroma_collection_name,
        settings.chroma_dir,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
