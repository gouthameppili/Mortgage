"""Document extraction: Docling for parsing/layout preservation, RapidOCR for
scanned-document OCR (Phase 1 verified configuration).

Single conversion pipeline: Docling with do_ocr=True and the RapidOCR backend.
Docling extracts native text layers directly and runs RapidOCR only on raster
(image) content, so one converter serves both digital and scanned PDFs.
Fast native text extraction via pypdf is used for digital PDFs with native text layers.
"""

from __future__ import annotations

import logging
import threading
import time
from pathlib import Path

import pypdf

from app.config import settings
from app.schemas import ExtractionMethod, ExtractionOutcome, TechnicalStatus

logger = logging.getLogger("haven-ai.extraction")

_CONVERTER_LOCK = threading.Lock()
_converter = None

# Deterministic probe results below this many non-whitespace characters are
# treated as "no usable native text layer" (scanned document).
_NATIVE_TEXT_MIN_CHARS = 1


def _get_converter():
    """Lazily build the single shared DocumentConverter (heavy model load)."""
    global _converter
    with _CONVERTER_LOCK:
        if _converter is None:
            from docling.datamodel.pipeline_options import PdfPipelineOptions, RapidOcrOptions
            from docling.document_converter import DocumentConverter, PdfFormatOption

            opts = PdfPipelineOptions()
            opts.do_ocr = True
            opts.ocr_options = RapidOcrOptions()
            opts.do_table_structure = False  # text pipeline only; skip TableFormer model download
            _converter = DocumentConverter(
                format_options={"pdf": PdfFormatOption(pipeline_options=opts)}
            )
        return _converter


def ensure_within_storage_root(path: Path, root: Path | None = None) -> Path:
    """Only files under the approved uploads root may be processed."""
    resolved_root = (root or settings.upload_dir).resolve()
    resolved = path.resolve()
    if resolved != resolved_root and resolved_root not in resolved.parents:
        raise ValueError("Document path is outside the allowed storage root")
    return resolved


def _extract_native_text(path: Path) -> tuple[str, bool, int | None]:
    """Fast native text probe & extraction using pypdf.

    If a clean native text layer is present, returns the text directly to avoid
    the multi-second overhead of deep-learning document converters.
    """
    try:
        reader = pypdf.PdfReader(str(path))
        if reader.is_encrypted:
            return "", False, None
        pages_text = []
        chars = 0
        for page in reader.pages:
            t = page.extract_text() or ""
            pages_text.append(t)
            chars += len("".join(t.split()))
        full_text = "\n\n".join(pages_text).strip()
        has_text = chars >= _NATIVE_TEXT_MIN_CHARS
        return (full_text if has_text else "", has_text, len(reader.pages))
    except Exception:
        return "", False, None


def _convert(path: Path) -> str:
    result = _get_converter().convert(str(path))
    return result.document.export_to_text() or ""


def extract_document(path: Path, allowed_root: Path | None = None) -> ExtractionOutcome:
    """Extract text from a stored PDF.

    Returns a fixed ExtractionOutcome; extraction/OCR problems are reported as
    technical statuses (EXTRACTION_FAILED / OCR_FAILED / EMPTY_EXTRACTION) —
    the caller (Node backend) owns every business decision.
    """
    started = time.monotonic()
    try:
        resolved = ensure_within_storage_root(path, allowed_root)
    except ValueError as exc:
        return ExtractionOutcome(status=TechnicalStatus.UNSUPPORTED_CONTENT, message=str(exc))

    native_text, has_native_text, page_count = _extract_native_text(resolved)

    if has_native_text and len(native_text.strip()) >= 20:
        # Fast path: digital PDF with clean native text layer (instant ~0.02s)
        text = native_text
        method = ExtractionMethod.NATIVE_TEXT
    else:
        # Scanned / raster fallback: run Docling with RapidOCR
        method = ExtractionMethod.OCR
        try:
            text = _convert(resolved)
        except Exception as exc:  # noqa: BLE001 - any parser failure is a technical status
            logger.warning("docling conversion failed for %s: %s", resolved.name, type(exc).__name__)
            return ExtractionOutcome(
                status=TechnicalStatus.EXTRACTION_FAILED,
                method=None,
                page_count=page_count,
                message=f"Document conversion failed ({type(exc).__name__})",
            )

    cleaned = (text or "").strip()
    if not cleaned:
        logger.info(
            "extraction produced no usable text (method=%s, chars=%d, latency=%.1fs)",
            method.value,
            len(cleaned),
            time.monotonic() - started,
        )
        return ExtractionOutcome(
            status=TechnicalStatus.EMPTY_EXTRACTION,
            method=method,
            page_count=page_count,
            raw_text_chars=0,
            message="No usable text could be extracted from the document",
        )

    logger.info(
        "extracted document (method=%s, pages=%s, chars=%d, latency=%.1fs)",
        method.value,
        page_count,
        len(cleaned),
        time.monotonic() - started,
    )
    return ExtractionOutcome(
        status=TechnicalStatus.OK,
        method=method,
        page_count=page_count,
        text=text,
        raw_text_chars=len(text),
        message=None,
    )
