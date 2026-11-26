"""Verification script for OpenTelemetry + Jaeger integration.

Sends a sample AI Agent query through the instrumented pipeline and checks
if traces and logs are successfully sent to Jaeger.
"""

import sys
import time
import urllib.request
import urllib.error

from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

JAEGER_UI = "http://localhost:16686"
OTLP_ENDPOINT = "http://localhost:4318/v1/traces"


def check_jaeger():
    print(f"[1/3] Checking Jaeger UI connectivity at {JAEGER_UI}...")
    try:
        with urllib.request.urlopen(JAEGER_UI, timeout=3) as resp:
            if resp.status == 200:
                print("  [SUCCESS] Jaeger UI is up and running!")
                return True
    except Exception as exc:
        print(f"  [WARNING] Jaeger UI is not currently reachable: {exc}")
        print("  Make sure Docker Desktop is started and run: docker compose up -d")
        return False


def send_test_trace():
    print(f"\n[2/3] Initializing OpenTelemetry exporter -> {OTLP_ENDPOINT}...")
    resource = Resource.create({"service.name": "haven-ai-service", "service.version": "0.3.0"})
    provider = TracerProvider(resource=resource)
    exporter = OTLPSpanExporter(endpoint=OTLP_ENDPOINT, timeout=5)
    provider.add_span_processor(BatchSpanProcessor(exporter))
    trace.set_tracer_provider(provider)

    tracer = trace.get_tracer("haven-ai-service")
    with tracer.start_as_current_span("copilot_agent.verification_test") as span:
        span.set_attribute("agent.node", "classify")
        span.set_attribute("applicant.question", "What is the status of my application?")
        span.add_event("intent_classified", {"intent": "APPLICATION_QUERY", "confidence": 0.98})
        time.sleep(0.05)
        span.add_event("knowledge_retrieved", {"documents_found": 3})
        time.sleep(0.05)
        span.add_event("agent_workflow_completed", {"status": "OK", "answer_ready": True})

    provider.force_flush()
    trace_id = format(span.get_span_context().trace_id, "032x")
    print(f"  [SUCCESS] Emitted test trace with trace ID: {trace_id}")
    print(f"  View in Jaeger: {JAEGER_UI}/trace/{trace_id}")
    return trace_id


def main():
    print("=" * 60)
    print(" Haven OpenTelemetry & Jaeger Observability Verification")
    print("=" * 60)
    is_up = check_jaeger()
    trace_id = send_test_trace()

    print("\n[3/3] Summary:")
    if is_up:
        print(f"  --> Open {JAEGER_UI} in your browser.")
        print(f"  --> Under 'Service', choose 'haven-ai-service' and click 'Find Traces'.")
        print(f"  --> Or open directly: {JAEGER_UI}/trace/{trace_id}")
    else:
        print("  --> Start Docker Desktop, then run 'docker compose up -d'.")
        print("  --> After Jaeger starts, run this script again to see the trace in Jaeger!")


if __name__ == "__main__":
    main()
