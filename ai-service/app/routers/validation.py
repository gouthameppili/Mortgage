"""Internal AI-service API. Excluded from the public OpenAPI contract by
design; only the Node backend may call these endpoints (localhost service).
"""

from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import ValidationError

from app.config import settings
from app.schemas import ValidationRequest, ValidationObservation
from app.services.extraction import ensure_within_storage_root
from app.graph.validation_graph import run_validation_pipeline

router = APIRouter()


@router.post(
    "/validate-document",
    response_model=ValidationObservation,
    summary="Internal: extraction + PII masking + LLM observation for one stored PDF",
    description=(
        "Returns extraction results, structured fields, evidence and technical "
        "status only. Never determines the authoritative ACCEPTED/REJECTED "
        "outcome; the Node backend owns all decisions and database writes."
    ),
)
def validate_document(request: ValidationRequest) -> ValidationObservation:
    # storage_path is the POSIX storage key relative to the shared uploads root
    # (or an absolute path inside that root). Resolve, then enforce containment,
    # and hand the RESOLVED path to the pipeline: a relative key must not be
    # re-resolved against the process CWD deeper in the graph.
    raw = Path(request.storage_path)
    candidate = raw if raw.is_absolute() else settings.upload_dir / raw
    try:
        resolved = ensure_within_storage_root(candidate)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if request.checklist_type not in {
        "PAYSLIP",
        "BANK_STATEMENT",
        "IDENTITY_PROOF",
        "ADDRESS_PROOF",
        "PURCHASE_AGREEMENT",
    }:
        raise HTTPException(status_code=400, detail="Unknown checklist_type")

    try:
        return run_validation_pipeline(
            request.model_copy(update={"storage_path": str(resolved)})
        )
    except ValidationError as exc:
        raise HTTPException(status_code=500, detail="AI pipeline returned a malformed shape") from exc
