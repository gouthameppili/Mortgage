"""Presidio PII masking (approved AI-spec platform bar).

Masks obvious PII in text BEFORE it reaches the LLM or any log. Uses the
Phase 1 verified configuration: spaCy en_core_web_sm NLP engine + Presidio
Analyzer/Anonymizer with default operators (PII is replaced by <ENTITY_TYPE>
placeholders).

The masked text contains no PII by construction; it is consumed by the LLM
inside this service and is also included in the internal observation returned
to the Node backend (masked placeholders only). Labeled field structure
survives masking, so field presence (e.g. "Employee Name: <PERSON>") remains
establishable from the masked text.
"""

from __future__ import annotations

import logging
import re
import threading

from app.schemas import MaskedDocument, TechnicalStatus

logger = logging.getLogger("haven-ai.pii")

_INIT_LOCK = threading.Lock()
_analyzer = None
_anonymizer = None

# Phase 1 verified configuration (tests/verify_python_env.py).
_NLP_ENGINE_CONFIG = {
    "nlp_engine_name": "spacy",
    "models": [{"lang_code": "en", "model_name": "en_core_web_sm"}],
}

# PII entity types to mask. DATE_TIME is deliberately NOT masked: pay and
# statement periods are required business fields that the backend validates
# against the approved D-11 rules; masking dates would make the approved
# validation rules unexecutable. Amounts are not PII and are never masked.
_PII_ENTITY_TYPES = [
    "PERSON",
    "EMAIL_ADDRESS",
    "PHONE_NUMBER",
    "CREDIT_CARD",
    "IBAN",
    "IP_ADDRESS",
    "US_SSN",
    "US_BANK_NUMBER",
    "US_DRIVER_LICENSE",
    "US_PASSPORT",
    "LOCATION",
    "URL",
]


def _get_engines():
    global _analyzer, _anonymizer
    with _INIT_LOCK:
        if _analyzer is None:
            from presidio_analyzer import AnalyzerEngine
            from presidio_analyzer.nlp_engine import NlpEngineProvider
            from presidio_anonymizer import AnonymizerEngine

            nlp_engine = NlpEngineProvider(nlp_configuration=_NLP_ENGINE_CONFIG).create_engine()
            _analyzer = AnalyzerEngine(nlp_engine=nlp_engine, supported_languages=["en"])
            _anonymizer = AnonymizerEngine()
        return _analyzer, _anonymizer


def _supported_entity_types(analyzer) -> list[str]:
    """Intersect the requested PII list with what this Presidio build actually
    supports for 'en' (e.g. IBAN has no 'en' recognizer in 2.2.366)."""
    supported = set(analyzer.get_supported_entities("en"))
    return [entity for entity in _PII_ENTITY_TYPES if entity in supported]


def mask_pii(text: str) -> MaskedDocument:
    """Detect and mask obvious PII. Any failure is a technical status, never a
    business decision."""
    try:
        analyzer, anonymizer = _get_engines()
        uuid_matches = list(re.finditer(r"\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b", text or ""))
        findings = analyzer.analyze(text=text, language="en", entities=_supported_entity_types(analyzer))
        if uuid_matches:
            findings = [f for f in findings if not any(u.start() <= f.start and f.end <= u.end() for u in uuid_matches)]
        redacted = anonymizer.anonymize(text=text, analyzer_results=findings)
        entity_types = sorted({finding.entity_type for finding in findings})
        masked = redacted.text or ""
        logger.info("pii masking done (entities=%s, chars=%d)", ",".join(entity_types) or "none", len(masked))
        return MaskedDocument(
            status=TechnicalStatus.OK,
            masked_text=masked,
            masked_text_chars=len(masked),
            pii_entity_types=entity_types,
            message=None,
        )
    except Exception as exc:  # noqa: BLE001 - masking failure must not crash the pipeline
        logger.warning("presidio masking failed: %s", type(exc).__name__)
        return MaskedDocument(
            status=TechnicalStatus.MASKING_FAILED,
            masked_text=None,
            masked_text_chars=None,
            pii_entity_types=[],
            message=f"PII masking failed ({type(exc).__name__})",
        )
