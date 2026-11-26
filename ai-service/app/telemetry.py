"""OpenTelemetry and Jaeger distributed tracing configuration for Haven AI Service.

Instruments FastAPI and LangGraph workflows so every step (intent classification,
PII guardrails, Chroma retrieval, Ollama LLM execution, output validation) is
captured as correlated spans and events inside Jaeger.
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

from app.config import settings

logger = logging.getLogger("haven-ai.telemetry")

_tracer: trace.Tracer | None = None
_initialized = False


def init_telemetry(app: FastAPI | None = None) -> trace.Tracer:
    """Initialize OpenTelemetry tracer provider and OTLP exporter for Jaeger."""
    global _tracer, _initialized
    if _initialized and _tracer is not None:
        return _tracer

    if not settings.otel_enabled:
        logger.info("OpenTelemetry is disabled via settings")
        _tracer = trace.get_tracer(settings.otel_service_name)
        _initialized = True
        return _tracer

    try:
        resource = Resource.create(
            {
                "service.name": settings.otel_service_name,
                "service.version": "0.3.0",
                "deployment.environment": "development",
            }
        )

        provider = TracerProvider(resource=resource)
        otlp_exporter = OTLPSpanExporter(
            endpoint=settings.otel_exporter_otlp_endpoint,
            timeout=5,
        )
        processor = BatchSpanProcessor(
            otlp_exporter,
            max_queue_size=2048,
            schedule_delay_millis=500,
        )
        provider.add_span_processor(processor)
        trace.set_tracer_provider(provider)

        if app is not None:
            FastAPIInstrumentor.instrument_app(
                app,
                tracer_provider=provider,
                excluded_urls="health",
            )

        _tracer = trace.get_tracer(settings.otel_service_name)
        _initialized = True
        logger.info(
            "OpenTelemetry initialized (service=%s, endpoint=%s)",
            settings.otel_service_name,
            settings.otel_exporter_otlp_endpoint,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("Failed to initialize OpenTelemetry exporter: %s", exc)
        _tracer = trace.get_tracer(settings.otel_service_name)
        _initialized = True

    return _tracer


def get_tracer() -> trace.Tracer:
    """Return the active tracer singleton."""
    global _tracer
    if _tracer is None:
        return init_telemetry()
    return _tracer


def record_span_event(name: str, attributes: dict[str, Any] | None = None) -> None:
    """Record a point-in-time event on the current active span (visible in Jaeger span logs)."""
    current_span = trace.get_current_span()
    if current_span and current_span.is_recording():
        clean_attrs = {}
        if attributes:
            for k, v in attributes.items():
                if isinstance(v, (bool, str, int, float)):
                    clean_attrs[k] = v
                else:
                    clean_attrs[k] = str(v)
        current_span.add_event(name, clean_attrs)
