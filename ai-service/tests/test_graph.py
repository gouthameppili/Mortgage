"""LangGraph pipeline tests (Milestone 5): bounded wiring with mocked stages."""

from __future__ import annotations

import pytest

import app.graph.validation_graph as vg
from app.schemas import (
    ExtractionMethod,
    ExtractionOutcome,
    ExtractedFieldValue,
    LlmObservation,
    MaskedDocument,
    TechnicalStatus,
    ValidationRequest,
)


@pytest.fixture()
def pipeline_mocks(monkeypatch):
    """Allows each test to install stage behaviour directly."""
    holder = {"extract": None, "mask": None, "llm": None}

    def install(extract=None, mask=None, llm=None):
        if extract is not None:
            monkeypatch.setattr(vg, "extract_document", extract)
        if mask is not None:
            monkeypatch.setattr(vg, "mask_pii", mask)
        if llm is not None:
            monkeypatch.setattr(vg, "run_structured_validation", llm)

    return install


def _ok_extraction(text="SOME DOCUMENT TEXT"):
    return ExtractionOutcome(
        status=TechnicalStatus.OK, method=ExtractionMethod.NATIVE_TEXT, page_count=1, text=text, raw_text_chars=len(text)
    )


def _ok_masking(masked="<MASKED> DOCUMENT"):
    return MaskedDocument(status=TechnicalStatus.OK, masked_text=masked, masked_text_chars=len(masked))


def _ok_llm():
    return LlmObservation(
        status=TechnicalStatus.OK,
        detected_document_type="PAYSLIP",
        classification_confident=True,
        fields={"net_pay": ExtractedFieldValue(present=True, value="78220.00", evidence="Net salary: 78220.00 INR")},
        missing_fields=[],
    )


def _request():
    return ValidationRequest(storage_path="storage/uploads/x/y.pdf", checklist_type="PAYSLIP")


def test_full_pipeline_runs_all_stages_in_order(pipeline_mocks):
    calls = []
    pipeline_mocks(
        extract=lambda path: calls.append("extract") or _ok_extraction(),
        mask=lambda text: calls.append("mask") or _ok_masking(),
        llm=lambda masked_text, checklist_type, llm_timeout_s=None, max_attempts=None, llm=None: calls.append("llm")
        or _ok_llm(),
    )
    observation = vg.run_validation_pipeline(_request())
    assert calls == ["extract", "mask", "llm"]
    assert observation.extraction.status is TechnicalStatus.OK
    assert observation.masking.status is TechnicalStatus.OK
    assert observation.llm.status is TechnicalStatus.OK
    assert observation.llm.detected_document_type == "PAYSLIP"


def test_extraction_failure_skips_masking_and_llm(pipeline_mocks):
    pipeline_mocks(
        extract=lambda path: ExtractionOutcome(
            status=TechnicalStatus.EXTRACTION_FAILED, message="Document conversion failed"
        ),
        mask=lambda text: pytest.fail("mask must not run when extraction failed"),
        llm=lambda *a, **k: pytest.fail("llm must not run when extraction failed"),
    )
    observation = vg.run_validation_pipeline(_request())
    assert observation.extraction.status is TechnicalStatus.EXTRACTION_FAILED
    assert observation.masking.status is TechnicalStatus.EXTRACTION_FAILED
    assert "skipped" in observation.masking.message
    assert observation.llm.status is TechnicalStatus.EXTRACTION_FAILED


def test_empty_extraction_skips_downstream_stages(pipeline_mocks):
    pipeline_mocks(
        extract=lambda path: ExtractionOutcome(status=TechnicalStatus.EMPTY_EXTRACTION),
        mask=lambda text: pytest.fail("mask must not run on empty extraction"),
        llm=lambda *a, **k: pytest.fail("llm must not run on empty extraction"),
    )
    observation = vg.run_validation_pipeline(_request())
    assert observation.extraction.status is TechnicalStatus.EMPTY_EXTRACTION
    assert observation.llm.status is TechnicalStatus.EMPTY_EXTRACTION


def test_masking_failure_skips_llm(pipeline_mocks):
    pipeline_mocks(
        extract=lambda path: _ok_extraction(),
        mask=lambda text: MaskedDocument(status=TechnicalStatus.MASKING_FAILED, message="PII masking failed"),
        llm=lambda *a, **k: pytest.fail("llm must not run when masking failed"),
    )
    observation = vg.run_validation_pipeline(_request())
    assert observation.masking.status is TechnicalStatus.MASKING_FAILED
    assert observation.llm.status is TechnicalStatus.MASKING_FAILED


def test_llm_timeout_is_observed_never_a_decision(pipeline_mocks):
    pipeline_mocks(
        extract=lambda path: _ok_extraction(),
        mask=lambda text: _ok_masking(),
        llm=lambda masked_text, checklist_type, llm_timeout_s=None, max_attempts=None, llm=None: LlmObservation(
            status=TechnicalStatus.LLM_TIMEOUT, attempts=2, message="LLM call exceeded the call timeout"
        ),
    )
    observation = vg.run_validation_pipeline(_request())
    assert observation.llm.status is TechnicalStatus.LLM_TIMEOUT
    assert observation.llm.detected_document_type is None
