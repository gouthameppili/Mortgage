"""Internal AI-service API for the Status Copilot. Excluded from the public
OpenAPI contract by design; only the Node backend may call this endpoint
(localhost service). The backend owns authentication, authorization,
application context resolution and all persistence; this endpoint only turns
the structured, pre-authorized context into a grounded answer or a safe
refusal status.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import ValidationError

from app.schemas import CopilotAnswer, CopilotChatRequest
from app.graph.copilot_graph import run_copilot_pipeline

router = APIRouter()


@router.post(
    "/copilot/chat",
    response_model=CopilotAnswer,
    summary="Internal: grounded Status Copilot answer for one applicant question",
    description=(
        "Answers from the application context supplied by the Node backend and "
        "the approved Chroma knowledge base only. Never predicts loan approval, "
        "never exposes other applicants' data and never changes application "
        "records; the Node backend remains authoritative."
    ),
)
def copilot_chat(request: CopilotChatRequest) -> CopilotAnswer:
    try:
        return run_copilot_pipeline(request)
    except ValidationError as exc:
        raise HTTPException(status_code=500, detail="AI pipeline returned a malformed shape") from exc
