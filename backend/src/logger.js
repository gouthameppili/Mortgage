"use strict";

const pino = require("pino");
const opentelemetry = require("@opentelemetry/api");
const env = require("./config/env");

const logger = pino(
  {
    level: process.env.LOG_LEVEL || "info",
    base: { service: "haven-backend", env: env.NODE_ENV },
    mixin() {
      try {
        const span = opentelemetry.trace.getActiveSpan();
        if (!span) return {};
        const spanCtx = span.spanContext();
        if (!spanCtx || !spanCtx.traceId) return {};
        return {
          trace_id: spanCtx.traceId,
          span_id: spanCtx.spanId,
        };
      } catch {
        return {};
      }
    },
    redact: {
      paths: [
        "password",
        "*.password",
        "req.body.password",
        "req.body.passwordHash",
        "passwordHash",
        "*.passwordHash",
        "authorization",
        "req.headers.authorization",
        "token",
        "*.token",
        "jwt",
        "*.jwt",
        "email",
        "*.email",
        "req.body.email",
      ],
      censor: "[REDACTED]",
    },
  },
  process.stdout
);

module.exports = logger;
