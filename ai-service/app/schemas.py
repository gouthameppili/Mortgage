"""Fixed Pydantic shapes for the internal backend-AI contract.

Approved contract principles:
- The AI service returns extraction results, structured fields, evidence and
  technical status only. It NEVER determines the authoritative ACCEPTED /
  REJECTED outcome and never accesses Prisma/SQLite.
- Every stage passes data in these fixed shapes; AI outputs are validated
  before use and rejected/repaired when malformed.
"""

from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class TechnicalStatus(str, Enum):
    """Technical outcome of an AI-service run. No business decisions live here."""

    OK = "OK"
    EXTRACTION_FAILED = "EXTRACTION_FAILED"
    UNSUPPORTED_CONTENT = "UNSUPPORTED_CONTENT"
    EMPTY_EXTRACTION = "EMPTY_EXTRACTION"
    OCR_FAILED = "OCR_FAILED"
    MASKING_FAILED = "MASKING_FAILED"
    LLM_FAILED = "LLM_FAILED"
    LLM_TIMEOUT = "LLM_TIMEOUT"


class ExtractionMethod(str, Enum):
    NATIVE_TEXT = "NATIVE_TEXT"
    OCR = "OCR"


class ExtractionOutcome(BaseModel):
    """Result of the Docling (+RapidOCR) extraction stage."""

    status: TechnicalStatus
    method: ExtractionMethod | None = None
    page_count: int | None = None
    text: str | None = Field(default=None, description="Extracted document text (unmasked; never logged)")
    raw_text_chars: int | None = None
    message: str | None = Field(default=None, description="Technical explanation only; no business decision")


class MaskedDocument(BaseModel):
    """Result of the Presidio masking stage."""

    status: TechnicalStatus
    masked_text: str | None = None
    masked_text_chars: int | None = None
    pii_entity_types: list[str] = Field(default_factory=list)
    message: str | None = None
    timings: dict[str, float] | None = None


class ExtractedFieldValue(BaseModel):
    """One structured field extracted by the LLM, with verbatim evidence."""

    present: bool
    value: str | None = None
    evidence: str | None = Field(default=None, description="Verbatim snippet supporting the value")


class LlmObservation(BaseModel):
    """Structured observation from the LLM stage. Contains NO business outcome."""

    status: TechnicalStatus
    detected_document_type: str | None = Field(
        default=None,
        description="Detected ChecklistItemType value or null when classification is not confident",
    )
    classification_confident: bool = False
    fields: dict[str, ExtractedFieldValue] = Field(default_factory=dict)
    missing_fields: list[str] = Field(default_factory=list)
    attempts: int = 0
    message: str | None = None
    timings: dict[str, float] | None = None


class ValidationRequest(BaseModel):
    """Internal request from the Node backend. The backend owns all decisions."""

    storage_path: str
    checklist_type: str
    llm_timeout_ms: int = 120_000


class ValidationObservation(BaseModel):
    """Internal response to the Node backend: observations + evidence only.

    The backend performs identity matching, applies the D-11 rules and derives
    the final ACCEPTED/REJECTED/EXCEPTION outcome and all database updates.
    """

    extraction: ExtractionOutcome
    masking: MaskedDocument
    llm: LlmObservation


# ---------------------------------------------------------------------------
# Phase 5 Status Copilot (internal backend-AI contract).
#
# The Node backend resolves and authorizes the application context and the
# conversation history and sends the minimum necessary structured data. The AI
# service never queries Prisma/SQLite, never sees other applicants' data and
# never changes application records; it returns a grounded answer plus source
# citations, or a safe refusal status.
# ---------------------------------------------------------------------------


class CopilotRunStatus(str, Enum):
    """Outcome of a copilot run. statuses other than OK carry a fixed safe
    answer produced deterministically (never model-invented)."""

    OK = "OK"
    INPUT_REJECTED = "INPUT_REJECTED"
    UNSUPPORTED_QUESTION = "UNSUPPORTED_QUESTION"
    MISSING_INFORMATION = "MISSING_INFORMATION"
    LLM_FAILED = "LLM_FAILED"
    LLM_TIMEOUT = "LLM_TIMEOUT"


class CopilotActionRequiredDoc(BaseModel):
    type: str
    description: str | None = None
    status: str
    is_mandatory: bool = True
    reason: str | None = None


class CopilotChecklistSummary(BaseModel):
    """Authoritative pre-computed checklist summary from backend."""

    total_count: int = 0
    mandatory_count: int = 0
    satisfied_count: int = 0
    pending_count: int = 0
    action_required_count: int = 0
    exception_count: int = 0
    outstanding_mandatory_count: int = 0
    all_mandatory_satisfied: bool = False
    satisfied_documents: list[str] = Field(default_factory=list)
    pending_documents: list[str] = Field(default_factory=list)
    action_required_documents: list[CopilotActionRequiredDoc] = Field(default_factory=list)
    exception_documents: list[CopilotActionRequiredDoc] = Field(default_factory=list)
    summary_statement: str | None = None


class CopilotChecklistItemContext(BaseModel):
    """One checklist item as recorded by the backend (already authorized)."""

    type: str
    description: str
    status: str
    is_mandatory: bool
    latest_validation_result: str | None = None
    latest_reason: str | None = None
    review_decision: str | None = None
    review_reason: str | None = None


class CopilotStageHistoryEntry(BaseModel):
    previous_stage: str | None = None
    new_stage: str
    changed_at: str | None = None


class CopilotApplicationContext(BaseModel):
    """Application data fetched live by the Node backend (minimum necessary)."""

    application_id: str
    application_reference: str | None = None
    applicant_name: str | None = None
    applicant_application_count: int | None = None
    applicant_applications: list[dict[str, Any]] = Field(default_factory=list)
    status: str
    current_stage: str | None = None
    checklist: list[CopilotChecklistItemContext] = Field(default_factory=list)
    checklist_summary: CopilotChecklistSummary | None = None
    outstanding_mandatory_count: int = 0
    needs_attention: bool = False
    stage_history: list[CopilotStageHistoryEntry] = Field(default_factory=list)
    requested_loan_amount_inr: float | int | None = None
    requested_loan_amount_formatted: str | None = None
    estimated_property_value_inr: float | int | None = None
    estimated_property_value_formatted: str | None = None
    property_type: str | None = None
    property_address: str | None = None


class CopilotConversationMessage(BaseModel):
    """One recent conversation turn supplied by the Node backend."""

    sender_type: str
    content: str
    created_at: str | None = None


class CopilotChatRequest(BaseModel):
    """Internal request from the Node backend for one copilot answer."""

    question: str = Field(min_length=1, max_length=4000)
    application_context: CopilotApplicationContext | None = None
    conversation_history: list[CopilotConversationMessage] = Field(default_factory=list)
    llm_timeout_ms: int = 90_000
    request_id: str | None = None


class CopilotSourceRef(BaseModel):
    """Citation for knowledge-base material used in an answer."""

    title: str
    document_name: str | None = None
    section: str | None = None
    reference: str | None = None


class CopilotAnswer(BaseModel):
    """Internal response to the Node backend.

    OK            -> grounded answer (+ optional knowledge-base sources).
    INPUT_REJECTED / UNSUPPORTED_QUESTION / MISSING_INFORMATION -> fixed safe
    answers produced deterministically by the guardrails (never the model).
    LLM_FAILED / LLM_TIMEOUT -> no answer; the Node backend maps these to
    502/504 and must not persist an assistant message.
    """

    status: CopilotRunStatus
    answer: str | None = None
    sources: list[CopilotSourceRef] = Field(default_factory=list)
    message: str | None = None
    timings: dict[str, float] | None = None
