"""Extraction-stage tests (Milestone 3): Docling parsing + RapidOCR fallback.

These tests exercise the real conversion pipeline and therefore take minutes
on a cold model load (Phase 1 measured 39-109 s); the converter singleton
keeps later conversions fast.
"""

from __future__ import annotations

from pathlib import Path

import pytest

from app.schemas import ExtractionMethod, TechnicalStatus
from app.services.extraction import extract_document, ensure_within_storage_root

from conftest import HVA001_DOCUMENTS


def test_native_text_pdf_extracts_ok(native_payslip_pdf: Path):
    outcome = extract_document(native_payslip_pdf, allowed_root=native_payslip_pdf.parent)
    assert outcome.status is TechnicalStatus.OK
    assert outcome.method is ExtractionMethod.NATIVE_TEXT
    assert outcome.page_count == 1
    assert "MERIDIAN TECHNOLOGIES" in outcome.text
    assert "Net salary: 78220.00" in outcome.text


def test_scanned_pdf_falls_back_to_rapidocr(scanned_payslip_pdf: Path):
    outcome = extract_document(scanned_payslip_pdf, allowed_root=scanned_payslip_pdf.parent)
    assert outcome.status is TechnicalStatus.OK
    assert outcome.method is ExtractionMethod.OCR
    assert "MERIDIAN TECHNOLOGIES" in outcome.text.upper()
    assert "78220.00" in outcome.text


def test_blank_image_pdf_reports_empty_extraction(blank_image_pdf: Path):
    outcome = extract_document(blank_image_pdf, allowed_root=blank_image_pdf.parent)
    assert outcome.status is TechnicalStatus.EMPTY_EXTRACTION
    assert not (outcome.text or "").strip()


def test_blank_native_pdf_reports_empty_extraction(blank_native_pdf: Path):
    outcome = extract_document(blank_native_pdf, allowed_root=blank_native_pdf.parent)
    assert outcome.status is TechnicalStatus.EMPTY_EXTRACTION


def test_corrupted_pdf_reports_extraction_failure(corrupted_pdf: Path):
    outcome = extract_document(corrupted_pdf, allowed_root=corrupted_pdf.parent)
    assert outcome.status in (
        TechnicalStatus.EXTRACTION_FAILED,
        TechnicalStatus.EMPTY_EXTRACTION,
    )


def test_missing_file_reports_extraction_failure(tmp_path: Path):
    outcome = extract_document(tmp_path / "absent.pdf", allowed_root=tmp_path)
    assert outcome.status is TechnicalStatus.EXTRACTION_FAILED


def test_paths_outside_the_allowed_root_are_rejected(tmp_path: Path):
    outcome = extract_document(tmp_path / "outside.pdf", allowed_root=tmp_path / "allowed")
    assert outcome.status is TechnicalStatus.UNSUPPORTED_CONTENT


def test_ensure_within_storage_root_allows_inside_paths(tmp_path: Path):
    root = tmp_path / "root"
    (root / "sub").mkdir(parents=True)
    resolved = ensure_within_storage_root(root / "sub" / "doc.pdf", root)
    assert resolved.is_absolute()


def test_ensure_within_storage_root_rejects_escape(tmp_path: Path):
    root = tmp_path / "root"
    root.mkdir()
    outside = tmp_path / "elsewhere.pdf"
    outside.write_bytes(b"x")
    with pytest.raises(ValueError):
        ensure_within_storage_root(outside, root)


@pytest.mark.skipif(not HVA001_DOCUMENTS.exists(), reason="HVA-001 synthetic dataset not generated")
def test_hva001_real_native_payslip_extracts():
    pdf = HVA001_DOCUMENTS / "payslip.pdf"
    outcome = extract_document(pdf, allowed_root=HVA001_DOCUMENTS)
    assert outcome.status is TechnicalStatus.OK
    assert "Arjun Mehta" in outcome.text
    assert "Meridian Technologies" in outcome.text
