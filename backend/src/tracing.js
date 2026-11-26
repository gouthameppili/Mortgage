"use strict";

const { NodeSDK } = require("@opentelemetry/sdk-node");
const { getNodeAutoInstrumentations } = require("@opentelemetry/auto-instrumentations-node");
const { OTLPTraceExporter } = require("@opentelemetry/exporter-trace-otlp-http");

const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://localhost:4318/v1/traces";
const enabled = process.env.OTEL_ENABLED !== "false";

let sdk = null;

if (enabled) {
  try {
    const traceExporter = new OTLPTraceExporter({
      url: endpoint,
    });

    sdk = new NodeSDK({
      serviceName: "haven-backend",
      traceExporter,
      instrumentations: [
        getNodeAutoInstrumentations({
          "@opentelemetry/instrumentation-fs": {
            enabled: false,
          },
        }),
      ],
    });

    sdk.start();
  } catch (err) {
    console.warn("[OpenTelemetry] Warning: failed to start SDK:", err.message);
  }
}

process.on("SIGTERM", () => {
  if (sdk) {
    sdk.shutdown().finally(() => process.exit(0));
  }
});

module.exports = sdk;
