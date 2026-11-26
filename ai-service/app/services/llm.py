"""LLM stage: structured document observation via the approved local model
(Ollama llama3.1:8b, provider behind a swappable adapter).

The LLM classifies the document and extracts structured field values with
verbatim evidence from PII-masked text. It NEVER produces the business
outcome (ACCEPTED/REJECTED/EXCEPTION) and never sees raw PII.

The backend validates every LLM output against the fixed Pydantic shape;
malformed output is retried within the approved attempt budget and then
reported as LLM_FAILED.
"""

from __future__ import annotations

import json
import logging
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError

from app.config import settings
from app.schemas import ExtractedFieldValue, LlmObservation, TechnicalStatus
from app.telemetry import get_tracer

logger = logging.getLogger("haven-ai.llm")

_LLM_LOCK = threading.Lock()
_llm = None

# Extraction targets per checklist type (approved D-11 working defaults +
# P8-D-03/P8-D-04). The backend derives the six mandatory payslip ITEMS from
# these fields: "salary period or pay date" is satisfied by the
# salary_period_start+salary_period_end pair OR a single pay_date.
# Optional payslip breakdown fields are extracted when present and are used by
# the backend for reconciliation only; they never cause rejection by absence.
# Identity matching is performed deterministically by the Node backend on the
# unmasked extraction text (C-13/C-14), so a masked value (e.g. "<PERSON>")
# does not prevent presence reporting for labeled name fields.
REQUIRED_FIELDS = {
    "PAYSLIP": [
        "employee_name",
        "employer_name",
        "salary_period_start",
        "salary_period_end",
        "pay_date",
        "gross_earnings",
        "total_deductions",
        "net_salary",
    ],
    "BANK_STATEMENT": [
        "statement_period_start",
        "statement_period_end",
        "opening_balance",
        "closing_balance",
    ],
    "IDENTITY_PROOF": [],
    "ADDRESS_PROOF": [],
    "PURCHASE_AGREEMENT": [],
}

# P8-D-03 optional payslip breakdown fields (reconciliation only).
OPTIONAL_FIELDS = {
    "PAYSLIP": ["basic_pay", "hra", "special_allowance", "employee_pf", "professional_tax", "tds"],
    "BANK_STATEMENT": [],
    "IDENTITY_PROOF": [],
    "ADDRESS_PROOF": [],
    "PURCHASE_AGREEMENT": [],
}

ALLOWED_DOCUMENT_TYPES = set(REQUIRED_FIELDS.keys())

_BANK_STATEMENT_FEW_SHOT = """Representative extraction example for BANK_STATEMENT:
Sample Document Text:
===
Apex Trust Bank - Statement of Account
Account Holder: <PERSON>
Statement Period: 01-Jun-2026 to 30-Jun-2026
OPENING BALANCE (01-Jun-2026): INR 45,000.00
TOTAL CREDITS: INR 60,000.00
TOTAL DEBITS: INR 25,000.00
CLOSING BALANCE (30-Jun-2026): INR 80,000.00
===
Expected JSON Output:
{
  "detected_document_type": "BANK_STATEMENT",
  "classification_confident": true,
  "fields": {
    "statement_period_start": {"present": true, "value": "01-Jun-2026", "evidence": "Statement Period: 01-Jun-2026 to 30-Jun-2026"},
    "statement_period_end": {"present": true, "value": "30-Jun-2026", "evidence": "Statement Period: 01-Jun-2026 to 30-Jun-2026"},
    "opening_balance": {"present": true, "value": "INR 45,000.00", "evidence": "OPENING BALANCE (01-Jun-2026): INR 45,000.00"},
    "closing_balance": {"present": true, "value": "INR 80,000.00", "evidence": "CLOSING BALANCE (30-Jun-2026): INR 80,000.00"}
  },
  "missing_fields": []
}"""

_PROMPT_TEMPLATE = """You are a document analysis engine for a mortgage application tracker.
You receive the PII-masked text of ONE document. Personal names, emails, phone
numbers and similar values appear as placeholders like <PERSON>; that is expected.

Classify the document and extract the requested structured fields.

Allowed document types (use exactly one): PAYSLIP, BANK_STATEMENT, IDENTITY_PROOF, ADDRESS_PROOF, PURCHASE_AGREEMENT.
The document is being reviewed for the checklist type: {checklist_type}.
Fields to extract for this checklist type: {required_fields}
Optional breakdown fields to extract when present (never mandatory): {optional_fields}

Return STRICT JSON only (no prose, no code fences), exactly this shape:
{{
  "detected_document_type": "<one of the allowed types or null>",
  "classification_confident": true | false,
  "fields": {{
    "<field_name>": {{"present": true | false, "value": "<extracted value or null>", "evidence": "<verbatim snippet from the text>"}}
  }},
  "missing_fields": ["<field names that are not present>"]
}}

Rules:
- You must evaluate and include EVERY required field listed above in the 'fields' object or in 'missing_fields'. Do not leave 'fields' empty.
- Never invent values. If a field is not clearly present, set present=false, value=null and list it in missing_fields.
- For a labeled name field whose value is masked as a placeholder (for example
  "Employee Name: <PERSON>"), set present=true with the verbatim masked line as
  evidence: the placeholder IS the extracted value.
- On a payslip, salary_period_start and salary_period_end apply when a salary
  period is shown; if only a single pay date is shown, extract pay_date instead.
- evidence must be copied verbatim from the provided text.
- Amounts must keep their numeric text exactly as written.
- Dates must keep their exact written form.
{few_shot_section}
Document text:
---
{masked_text}
---"""


def _get_llm():
    global _llm
    with _LLM_LOCK:
        if _llm is None:
            from langchain_ollama import ChatOllama

            _llm = ChatOllama(
                model=settings.llm_model,
                temperature=0,
                num_predict=1024,
                base_url=settings.ollama_base_url,
            )
        return _llm


def _strip_json_fences(content: str) -> str:
    cleaned = content.strip()
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, flags=re.S)
    if fence:
        return fence.group(1).strip()
    return cleaned


def _parse_observation(content: str, checklist_type: str | None = None) -> LlmObservation:
    data = json.loads(_strip_json_fences(content))
    detected = data.get("detected_document_type")
    if detected is not None and detected not in ALLOWED_DOCUMENT_TYPES:
        # Unusable classification value -> not confident (backend routes to EXCEPTION).
        data["detected_document_type"] = None
        data["classification_confident"] = False
    fields_raw = data.get("fields") or {}
    fields: dict[str, ExtractedFieldValue] = {}
    for key, value in fields_raw.items():
        if not isinstance(value, dict):
            continue
        fields[str(key)] = ExtractedFieldValue(
            present=bool(value.get("present")),
            value=value.get("value"),
            evidence=value.get("evidence"),
        )
    reqs = REQUIRED_FIELDS.get(checklist_type, []) if checklist_type else []
    if reqs and not fields and not (data.get("missing_fields") or []):
        raise ValueError(f"LLM returned empty fields and empty missing_fields for {checklist_type}")

    return LlmObservation(
        status=TechnicalStatus.OK,
        detected_document_type=data.get("detected_document_type"),
        classification_confident=bool(data.get("classification_confident")),
        fields=fields,
        missing_fields=[str(m) for m in (data.get("missing_fields") or [])],
        message=None,
    )


def run_structured_validation(
    masked_text: str,
    checklist_type: str,
    llm_timeout_s: float | None = None,
    max_attempts: int | None = None,
    llm=None,
) -> LlmObservation:
    """Run the structured observation stage. All failures resolve to technical
    statuses (LLM_TIMEOUT / LLM_FAILED) - never a business decision."""
    timeout_s = llm_timeout_s if llm_timeout_s is not None else settings.llm_call_timeout_s
    attempts = max(1, max_attempts if max_attempts is not None else settings.llm_max_attempts)

    few_shot_section = f"\n{_BANK_STATEMENT_FEW_SHOT}\n" if checklist_type == "BANK_STATEMENT" else ""
    prompt = _PROMPT_TEMPLATE.format(
        checklist_type=checklist_type,
        required_fields=", ".join(REQUIRED_FIELDS.get(checklist_type, [])) or "none (classification only)",
        optional_fields=", ".join(OPTIONAL_FIELDS.get(checklist_type, [])) or "none",
        few_shot_section=few_shot_section,
        masked_text=masked_text,
    )

    tracer = get_tracer()
    with tracer.start_as_current_span("document_validation.llm_call") as span:
        span.set_attribute("llm.model", settings.llm_model)
        span.set_attribute("llm.prompt", prompt)
        span.set_attribute("llm.prompt_length_chars", len(prompt))
        span.set_attribute("checklist_type", checklist_type)
        span.add_event("llm_prompt_prepared", {"prompt": prompt, "model": settings.llm_model})

        last_message = None
        timed_out = False
        for attempt in range(1, attempts + 1):
            executor = ThreadPoolExecutor(max_workers=1)
            t0 = time.perf_counter()
            try:
                model = llm if llm is not None else _get_llm()
                future = executor.submit(model.invoke, prompt)
                content = future.result(timeout=timeout_s).content
                latency_ms = round((time.perf_counter() - t0) * 1000, 2)
                raw_text = content if isinstance(content, str) else str(content)
                span.add_event(f"llm_attempt_{attempt}_response", {"raw_response": raw_text, "latency_ms": latency_ms})

                observation = _parse_observation(raw_text, checklist_type=checklist_type)
                observation.attempts = attempt
                span.set_attribute("llm.raw_response", raw_text)
                span.set_attribute("llm.response_time_ms", latency_ms)
                span.set_attribute("llm.detected_type", observation.detected_document_type or "")
                span.set_attribute("llm.fields_extracted_count", len(observation.fields))
                span.add_event("llm_observation_finalized", {
                    "detected_type": observation.detected_document_type or "",
                    "fields_count": len(observation.fields),
                    "latency_ms": latency_ms,
                })

                logger.info(
                    "llm observation ok (attempt=%d, type=%s, confident=%s, fields=%d, latency=%.2fms)",
                    attempt,
                    observation.detected_document_type,
                    observation.classification_confident,
                    len(observation.fields),
                    latency_ms,
                )
                return observation
            except FutureTimeoutError:
                timed_out = True
                last_message = f"LLM call exceeded the {timeout_s:.0f}s call timeout"
                logger.warning("llm attempt %d timed out", attempt)
            except (json.JSONDecodeError, ValueError, TypeError) as exc:
                last_message = f"LLM returned unusable output ({type(exc).__name__})"
                logger.warning("llm attempt %d returned unusable output", attempt)
            except Exception as exc:  # noqa: BLE001 - LLM failures are technical statuses
                last_message = f"LLM call failed ({type(exc).__name__})"
                logger.warning("llm attempt %d failed: %s", attempt, type(exc).__name__)
            finally:
                executor.shutdown(wait=False, cancel_futures=True)

        return LlmObservation(
            status=TechnicalStatus.LLM_TIMEOUT if timed_out else TechnicalStatus.LLM_FAILED,
            attempts=attempts,
            message=last_message,
        )
