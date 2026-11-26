"""LangGraph orchestration for the document-validation pipeline (approved
platform bar): one clear state graph connecting the separate stages
extraction -> PII masking -> LLM structured observation, with a fixed Pydantic
state shape and bounded behaviour (no loops; the LLM stage has its own
attempt/timeout budget).

The graph produces observations and evidence only. The Node backend owns the
deterministic identity check, the D-11 rules, the final outcome and every
database write.
"""

from __future__ import annotations

import logging
from pathlib import Path

from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field

from app.schemas import (
    ExtractionOutcome,
    LlmObservation,
    MaskedDocument,
    TechnicalStatus,
    ValidationRequest,
    ValidationObservation,
)
from app.services.extraction import extract_document
from app.services.pii import mask_pii
from app.services.llm import run_structured_validation
from app.telemetry import get_tracer

logger = logging.getLogger("haven-ai.graph")


class ValidationState(BaseModel):
    """Fixed state shape passed between every node."""

    storage_path: str
    checklist_type: str
    llm_timeout_s: float = 120.0
    extraction: ExtractionOutcome | None = None
    masking: MaskedDocument | None = None
    llm: LlmObservation | None = None


def _extract_node(state: ValidationState) -> dict:
    tracer = get_tracer()
    with tracer.start_as_current_span("document_validation.extract") as span:
        outcome = extract_document(Path(state.storage_path))
        span.set_attribute("extraction.status", outcome.status.value)
        span.set_attribute("extraction.pages", outcome.page_count)
        span.set_attribute("extraction.char_count", len(outcome.text or ""))
        span.add_event("extraction_completed", {
            "status": outcome.status.value,
            "pages": outcome.page_count,
            "ocr_used": outcome.method.value if outcome.method else "none",
        })
        return {"extraction": outcome}


def _mask_node(state: ValidationState) -> dict:
    tracer = get_tracer()
    with tracer.start_as_current_span("document_validation.mask_pii") as span:
        extraction = state.extraction
        if extraction is None or extraction.status is not TechnicalStatus.OK:
            reason = "skipped because extraction did not succeed"
            if extraction is not None and extraction.message:
                reason += f" ({extraction.message})"
            span.set_attribute("masking.skipped", True)
            return {
                "masking": MaskedDocument(
                    status=extraction.status if extraction is not None else TechnicalStatus.EXTRACTION_FAILED,
                    message=reason,
                )
            }
        outcome = mask_pii(extraction.text or "")
        span.set_attribute("masking.status", outcome.status.value)
        span.set_attribute("masking.entities_found", len(outcome.pii_entity_types or []))
        span.add_event("pii_masked", {
            "status": outcome.status.value,
            "entities_count": len(outcome.pii_entity_types or []),
        })
        return {"masking": outcome}


def _llm_node(state: ValidationState) -> dict:
    tracer = get_tracer()
    with tracer.start_as_current_span("document_validation.llm_observation") as span:
        masking = state.masking
        if masking is None or masking.status is not TechnicalStatus.OK or not (masking.masked_text or "").strip():
            span.set_attribute("llm.skipped", True)
            return {
                "llm": LlmObservation(
                    status=masking.status if masking is not None else TechnicalStatus.MASKING_FAILED,
                    message="LLM stage skipped because no masked text was available",
                )
            }
        observation = run_structured_validation(
            masked_text=masking.masked_text or "",
            checklist_type=state.checklist_type,
            llm_timeout_s=state.llm_timeout_s,
        )
        span.set_attribute("llm.status", observation.status.value)
        doc_type = observation.detected_document_type or "UNKNOWN"
        span.set_attribute("llm.classification", doc_type)
        span.add_event("llm_observation_completed", {
            "status": observation.status.value,
            "classification": doc_type,
        })
        return {"llm": observation}


_graph = None


def _get_graph():
    global _graph
    if _graph is None:
        builder = StateGraph(ValidationState)
        builder.add_node("extract", _extract_node)
        builder.add_node("mask", _mask_node)
        builder.add_node("llm_validate", _llm_node)
        builder.add_edge(START, "extract")
        builder.add_edge("extract", "mask")
        builder.add_edge("mask", "llm_validate")
        builder.add_edge("llm_validate", END)
        _graph = builder.compile()
    return _graph


def run_validation_pipeline(request: ValidationRequest) -> ValidationObservation:
    """Run the bounded pipeline and return the fixed observation shape."""
    tracer = get_tracer()
    with tracer.start_as_current_span("document_validation.pipeline") as root_span:
        root_span.set_attribute("checklist_type", request.checklist_type)
        root_span.set_attribute("storage_path", request.storage_path)
        root_span.add_event("pipeline_started", {"checklist_type": request.checklist_type})

        state = _get_graph().invoke(
            ValidationState(
                storage_path=request.storage_path,
                checklist_type=request.checklist_type,
                llm_timeout_s=request.llm_timeout_ms / 1000.0,
            )
        )
        extraction = state["extraction"]
        masking = state["masking"]
        llm = state["llm"]

        ext_status = extraction.status.value if extraction else "none"
        mask_status = masking.status.value if masking else "none"
        llm_status = llm.status.value if llm else "none"

        root_span.set_attribute("extraction.status", ext_status)
        root_span.set_attribute("masking.status", mask_status)
        root_span.set_attribute("llm.status", llm_status)
        root_span.add_event("pipeline_completed", {
            "extraction": ext_status,
            "masking": mask_status,
            "llm": llm_status,
        })

        logger.info(
            "pipeline done (extraction=%s masking=%s llm=%s)",
            ext_status,
            mask_status,
            llm_status,
        )
        return ValidationObservation(
            extraction=extraction or ExtractionOutcome(status=TechnicalStatus.EXTRACTION_FAILED),
            masking=masking or MaskedDocument(status=TechnicalStatus.MASKING_FAILED),
            llm=llm or LlmObservation(status=TechnicalStatus.LLM_FAILED, message="LLM stage did not run"),
        )
