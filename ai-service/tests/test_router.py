"""Internal HTTP endpoint tests (Milestone 5) via FastAPI TestClient."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app
from app.config import settings

client = TestClient(app)


def test_validate_document_rejects_paths_outside_the_uploads_root(tmp_path: Path):
    outside = tmp_path / "doc.pdf"
    outside.write_bytes(b"%PDF-1.4 fake")
    response = client.post(
        "/validate-document",
        json={"storage_path": str(outside), "checklist_type": "PAYSLIP"},
    )
    assert response.status_code == 400
    assert "outside the allowed storage root" in response.json()["detail"]


def test_validate_document_rejects_unknown_checklist_type(tmp_path: Path):
    inside = settings.upload_dir / "type-check.pdf"
    inside.parent.mkdir(parents=True, exist_ok=True)
    inside.write_bytes(b"%PDF-1.4 fake")
    try:
        response = client.post(
            "/validate-document",
            json={"storage_path": str(inside), "checklist_type": "PASSPORT_BOOK"},
        )
        assert response.status_code == 400
    finally:
        inside.unlink(missing_ok=True)


def test_health_endpoint_removes_nothing():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_validate_document_resolves_relative_keys_against_upload_dir(
    tmp_path: Path, monkeypatch
):
    """Live regression: the backend sends POSIX keys relative to the uploads
    root. The relative key must resolve against settings.upload_dir (never the
    process CWD), and the pipeline must receive the resolved path."""
    monkeypatch.setattr(settings, "upload_dir", tmp_path)
    nested = tmp_path / "app-1" / "item-1" / "doc-1.pdf"
    nested.parent.mkdir(parents=True)
    nested.write_bytes(b"%PDF-1.4 fake")  # extraction will fail on content, but path handling is what matters
    response = client.post(
        "/validate-document",
        json={"storage_path": "app-1/item-1/doc-1.pdf", "checklist_type": "PAYSLIP"},
    )
    assert response.status_code == 200
    outcome = response.json()
    # Content is fake, so extraction fails technically — but NOT with the
    # containment error, and the path was resolved (no CWD-based lookup).
    assert outcome["extraction"]["status"] == "EXTRACTION_FAILED"
    assert "outside the allowed storage root" not in (outcome["extraction"]["message"] or "")


def test_validate_document_rejects_relative_keys_escaping_the_root(
    tmp_path: Path, monkeypatch
):
    monkeypatch.setattr(settings, "upload_dir", tmp_path)
    response = client.post(
        "/validate-document",
        json={"storage_path": "../escape.pdf", "checklist_type": "PAYSLIP"},
    )
    assert response.status_code == 400
    assert "outside the allowed storage root" in response.json()["detail"]
