"""Presidio PII masking tests (Milestone 4): synthetic PII only."""

from __future__ import annotations

from app.schemas import TechnicalStatus
from app.services.pii import mask_pii

SYNTHETIC_TEXT = (
    "Contact Jane Q. Tester at jane.tester@example.com or 415-555-0132, "
    "card 4111 1111 1111 1111. Salary 5000.00 net pay for period 2026-10-01."
)


def test_pii_is_detected_and_masked():
    result = mask_pii(SYNTHETIC_TEXT)
    assert result.status is TechnicalStatus.OK
    assert "PERSON" in result.pii_entity_types
    assert "EMAIL_ADDRESS" in result.pii_entity_types
    assert "PHONE_NUMBER" in result.pii_entity_types
    assert "CREDIT_CARD" in result.pii_entity_types


def test_masked_output_hides_raw_pii():
    result = mask_pii(SYNTHETIC_TEXT)
    masked = result.masked_text or ""
    assert "jane.tester@example.com" not in masked
    assert "415-555-0132" not in masked
    assert "4111 1111 1111 1111" not in masked
    assert "<" in masked  # default replace operator emits <ENTITY_TYPE> markers


def test_non_pii_content_survives_masking():
    result = mask_pii(SYNTHETIC_TEXT)
    masked = result.masked_text or ""
    # Non-PII business content (amounts, dates) must not be masked away.
    assert "5000.00" in masked
    assert "2026-10-01" in masked


def test_empty_text_masks_to_empty():
    result = mask_pii("")
    assert result.status is TechnicalStatus.OK
    assert result.masked_text == ""
    assert result.pii_entity_types == []
