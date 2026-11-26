"""Live end-to-end pipeline test (Milestone 5/8): real PDF -> Docling ->
RapidOCR fallback -> Presidio -> llama3.1:8b -> fixed observation shape.

Slow (minutes on a cold model load); runs against the real local stack.
Uses a temporary uploads root so the shared storage tree is never touched
(OneDrive-synced folders can deny directory cleanup after sync handles close).
"""

from __future__ import annotations

import shutil
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app
from app.config import settings

from conftest import HVA001_DOCUMENTS, _build_native_payslip

client = TestClient(app)


def test_live_pipeline_on_hva001_payslip(tmp_path: Path, monkeypatch):
    source = HVA001_DOCUMENTS / "payslip.pdf"
    if not source.exists():
        # Fall back to a controlled generated fixture when the dataset copy is absent.
        source = tmp_path / "native-payslip.pdf"
        _build_native_payslip(source)

    # Redirect the AI service's allowed storage root to the temp directory.
    upload_root = tmp_path / "uploads"
    upload_root.mkdir()
    monkeypatch.setattr(settings, "upload_dir", upload_root)

    target = upload_root / "test-live" / "payslip.pdf"
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(source, target)

    response = client.post(
        "/validate-document",
        json={"storage_path": str(target), "checklist_type": "PAYSLIP"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["extraction"]["status"] == "OK"
    assert body["masking"]["status"] == "OK"
    # Observation shape only — no business outcome is ever returned.
    assert "detected_document_type" in body["llm"]
    assert "fields" in body["llm"]
