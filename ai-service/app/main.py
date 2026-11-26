"""Haven AI service.

Phase 1: /health infrastructure probe.
Phase 4: internal /validate-document pipeline (extraction -> PII masking ->
LLM observation). Observations and evidence only; the Node backend owns all
business decisions and database access.
Phase 5: internal /copilot/chat Status Copilot pipeline (classification ->
guardrails + PII masking -> optional Chroma retrieval -> grounded answer).
Answers and citations only; the Node backend owns authorization, application
context and persistence.
"""

from __future__ import annotations

import contextlib
import json
import threading
import urllib.request
from collections.abc import Iterator

from fastapi import FastAPI

from app.config import settings
from app.routers.validation import router as validation_router
from app.routers.copilot import router as copilot_router
from app.telemetry import init_telemetry

app = FastAPI(title="Haven AI Service", version="0.3.0")

# Initialize OpenTelemetry instrumentation for FastAPI and background spans
init_telemetry(app)


@contextlib.asynccontextmanager
async def lifespan(_: FastAPI) -> Iterator[None]:
    # Warm up heavy singletons (Docling/RapidOCR converter, spaCy NLP, Chroma store,
    # LangGraph copilot graph, and Ollama model weights) in a background thread so
    # the first real user message does not incur a 60-90s cold start.
    def _warm_up() -> None:
        try:
            from app.services.extraction import _get_converter

            _get_converter()
        except Exception:  # noqa: BLE001 - warm-up is best-effort
            pass
        try:
            from app.services.pii import _get_engines

            _get_engines()
        except Exception:  # noqa: BLE001
            pass
        try:
            from app.graph.copilot_graph import _get_graph

            _get_graph()
        except Exception:  # noqa: BLE001
            pass
        try:
            from app.services.knowledge import _get_collection

            _get_collection()
        except Exception:  # noqa: BLE001
            pass
        try:
            payload = json.dumps({
                "model": settings.llm_model,
                "prompt": "warmup",
                "keep_alive": "15m",
                "options": {"num_predict": 1},
            }).encode("utf-8")
            req = urllib.request.Request(
                f"{settings.ollama_base_url}/api/generate",
                data=payload,
                headers={"Content-Type": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=10.0) as resp:
                resp.read()
        except Exception:  # noqa: BLE001 - Ollama may not be running yet; safely ignore
            pass

    threading.Thread(target=_warm_up, name="haven-ai-warmup", daemon=True).start()
    yield


app.include_router(validation_router)
app.include_router(copilot_router)


def _ollama_version(timeout_s: float = 3.0) -> str | None:
    try:
        with urllib.request.urlopen(
            f"{settings.ollama_base_url}/api/version", timeout=timeout_s
        ) as resp:
            return json.loads(resp.read().decode()).get("version")
    except Exception:
        return None


@app.get("/health")
def health() -> dict:
    chroma_dir_ok = settings.chroma_dir.exists()
    return {
        "status": "ok",
        "service": "haven-ai",
        "checks": {
            "ollama": {"reachable": _ollama_version() is not None},
            "chroma_dir": {"present": chroma_dir_ok, "path": str(settings.chroma_dir)},
        },
    }
