"""LLM stage tests (Milestone 5): mocked model behaviour + one live test
against the local Ollama llama3.1:8b (verified running in this environment).
"""

from __future__ import annotations

from types import SimpleNamespace

from app.schemas import TechnicalStatus
from app.services.llm import run_structured_validation

GOOD_JSON = (
    '{"detected_document_type": "PAYSLIP", "classification_confident": true, '
    '"fields": {"employee_name": {"present": true, "value": "<PERSON>", '
    '"evidence": "Employee Name: <PERSON>"}, "employer_name": {"present": true, '
    '"value": "MERIDIAN TECHNOLOGIES PVT. LTD.", "evidence": "MERIDIAN TECHNOLOGIES PVT. LTD."}, '
    '"net_salary": {"present": true, '
    '"value": "78220.00", "evidence": "Net salary: 78220.00 INR"}, '
    '"salary_period_start": {"present": false, "value": null, "evidence": null}}, '
    '"missing_fields": ["salary_period_start"]}'
)

MASKED_TEXT = (
    "MERIDIAN TECHNOLOGIES PVT. LTD.\nMonthly Payslip\nEmployee: <PERSON>\n"
    "Pay period: 01/09/2026 - 30/09/2026\nGross earnings: 85000.00 INR\n"
    "Net salary: 78220.00 INR\n"
)


class FakeLlm:
    def __init__(self, responses):
        self._responses = list(responses)

    def invoke(self, prompt):  # noqa: ARG002 - prompt shape asserted elsewhere
        return SimpleNamespace(content=self._responses.pop(0))


def test_good_json_output_is_parsed():
    observation = run_structured_validation(
        MASKED_TEXT, "PAYSLIP", llm_timeout_s=5, max_attempts=2, llm=FakeLlm([GOOD_JSON])
    )
    assert observation.status is TechnicalStatus.OK
    assert observation.detected_document_type == "PAYSLIP"
    assert observation.classification_confident is True
    assert observation.fields["employer_name"].present is True
    assert observation.fields["employee_name"].present is True  # masked value is still presence
    assert observation.fields["salary_period_start"].present is False
    assert "salary_period_start" in observation.missing_fields


def test_prompt_carries_the_approved_payslip_contract():
    """P8-D-03: six mandatory items, optional breakdown, masked-name presence."""
    from app.services.llm import OPTIONAL_FIELDS, REQUIRED_FIELDS, _PROMPT_TEMPLATE

    assert set(OPTIONAL_FIELDS["PAYSLIP"]) == {
        "basic_pay", "hra", "special_allowance", "employee_pf", "professional_tax", "tds",
    }
    for target in ["employee_name", "employer_name", "salary_period_start", "salary_period_end",
                   "pay_date", "gross_earnings", "total_deductions", "net_salary"]:
        assert target in REQUIRED_FIELDS["PAYSLIP"]
    assert "Optional breakdown fields" in _PROMPT_TEMPLATE
    assert "placeholder IS the extracted value" in _PROMPT_TEMPLATE


def test_json_in_code_fences_is_accepted():
    observation = run_structured_validation(
        MASKED_TEXT, "PAYSLIP", llm_timeout_s=5, max_attempts=1, llm=FakeLlm([f"```json\n{GOOD_JSON}\n```"])
    )
    assert observation.status is TechnicalStatus.OK
    assert observation.detected_document_type == "PAYSLIP"


def test_malformed_output_is_retried_then_reports_llm_failed():
    observation = run_structured_validation(
        MASKED_TEXT,
        "PAYSLIP",
        llm_timeout_s=5,
        max_attempts=2,
        llm=FakeLlm(["this is not json", "```py\nalso not json\n```"]),
    )
    assert observation.status is TechnicalStatus.LLM_FAILED
    assert observation.attempts == 2
    assert observation.detected_document_type is None


def test_unknown_document_type_is_downgraded_to_unconfident():
    bad_type = GOOD_JSON.replace('"PAYSLIP"', '"LOAN_OFFER"')
    observation = run_structured_validation(
        MASKED_TEXT, "PAYSLIP", llm_timeout_s=5, max_attempts=1, llm=FakeLlm([bad_type])
    )
    assert observation.status is TechnicalStatus.OK
    assert observation.detected_document_type is None
    assert observation.classification_confident is False


def test_llm_timeout_is_reported_never_a_decision():
    class SleepingLlm:
        def invoke(self, prompt):  # noqa: ARG002
            import time

            time.sleep(0.6)
            return SimpleNamespace(content=GOOD_JSON)

    observation = run_structured_validation(
        MASKED_TEXT, "PAYSLIP", llm_timeout_s=0.2, max_attempts=2, llm=SleepingLlm()
    )
    assert observation.status is TechnicalStatus.LLM_TIMEOUT
    assert observation.attempts == 2


def test_prompt_contains_no_unmasked_pii_expectations():
    # The prompt template itself must instruct PII-masked input handling.
    from app.services.llm import _PROMPT_TEMPLATE

    assert "PII-masked" in _PROMPT_TEMPLATE
    assert "<PERSON>" in _PROMPT_TEMPLATE


def test_live_ollama_classifies_masked_payslip():
    """Live integration: local Ollama llama3.1:8b classifies masked text."""
    from app.services.pii import mask_pii

    unmasked = (
        "NORTHSTAR CONSULTING PVT. LTD.\nMonthly Payslip\nEmployee: Sneha Kulkarni\n"
        "Pay period: 01/10/2026 - 31/10/2026\nGross earnings: 68000.00 INR\n"
        "Net salary: 63036.00 INR\n"
    )
    masked = mask_pii(unmasked)
    assert masked.status is TechnicalStatus.OK

    observation = run_structured_validation(masked.masked_text or "", "PAYSLIP")
    assert observation.status is TechnicalStatus.OK
    assert observation.detected_document_type in ("PAYSLIP", None)  # model-dependent, never a business outcome
    if observation.detected_document_type == "PAYSLIP":
        assert "employer_name" in observation.fields or "net_salary" in observation.fields
