"use strict";

/**
 * HTTP client for the internal Python FastAPI AI service (approved internal
 * contract). The backend owns identity matching, D-11 rule application, the
 * final ACCEPTED/REJECTED/EXCEPTION decision and all database writes; the AI
 * service returns extraction results, structured fields, evidence and
 * technical status only. The AI service has no access to Prisma/SQLite.
 */

const env = require("../config/env");

class AiServiceError extends Error {
  /**
   * @param {"AI_SERVICE_ERROR" | "AI_SERVICE_TIMEOUT"} code approved error code
   * @param {string} message
   * @param {unknown} [cause]
   */
  constructor(code, message, cause) {
    super(message);
    this.name = "AiServiceError";
    this.code = code;
    this.cause = cause;
  }
}

// Approved working defaults (configurable; tests override with short values):
// 120 s LLM call timeout, max 2 attempts, 300 s overall validation budget.
// Docling extraction time runs inside the AI service and counts against the
// overall budget, which is enforced here as the whole-call deadline.
const DEFAULT_OVERALL_TIMEOUT_MS = 300_000;
const DEFAULT_ATTEMPTS = 2;
const DEFAULT_LLM_TIMEOUT_MS = 120_000;

function classifyError(err) {
  if (err instanceof AiServiceError) return err;
  if (err && (err.name === "TimeoutError" || err.name === "AbortError")) {
    return new AiServiceError("AI_SERVICE_TIMEOUT", "AI validation timed out", err);
  }
  return new AiServiceError("AI_SERVICE_ERROR", "AI service is unreachable or failed", err);
}

/** Technical statuses the internal contract allows (mirror of the AI service
 * Pydantic enum; P8-D-06: the backend validates the AI response shape). */
const TECHNICAL_STATUSES = new Set([
  "OK",
  "EXTRACTION_FAILED",
  "UNSUPPORTED_CONTENT",
  "EMPTY_EXTRACTION",
  "OCR_FAILED",
  "MASKING_FAILED",
  "LLM_FAILED",
  "LLM_TIMEOUT",
]);

/**
 * Validates the fixed internal observation shape before it can drive any
 * decision (P8-D-06). A malformed response is a service error (retryable
 * within the approved attempt budget) and must never be trusted as data.
 */
function isValidObservation(data) {
  return (
    Boolean(data) &&
    typeof data === "object" &&
    data.extraction &&
    TECHNICAL_STATUSES.has(data.extraction.status) &&
    data.masking &&
    TECHNICAL_STATUSES.has(data.masking.status) &&
    data.llm &&
    TECHNICAL_STATUSES.has(data.llm.status) &&
    typeof data.llm.classification_confident === "boolean" &&
    (data.llm.fields === undefined || typeof data.llm.fields === "object")
  );
}

/** Base URL resolved at call time so tests can retarget the service via env. */
function configuredBaseUrl() {
  return process.env.AI_SERVICE_URL || env.AI_SERVICE_URL;
}

async function validateDocument({
  storagePath,
  checklistType,
  baseUrl = configuredBaseUrl(),
  overallTimeoutMs = DEFAULT_OVERALL_TIMEOUT_MS,
  llmTimeoutMs = DEFAULT_LLM_TIMEOUT_MS,
  attempts = DEFAULT_ATTEMPTS,
  requestId,
} = {}) {
  const deadline = Date.now() + overallTimeoutMs;
  let lastError;

  for (let attempt = 1; attempt <= Math.max(1, attempts); attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, "")}/validate-document`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storage_path: storagePath,
          checklist_type: checklistType,
          llm_timeout_ms: llmTimeoutMs,
        ...(requestId ? { request_id: requestId } : {}),
        }),
        signal: AbortSignal.timeout(remaining),
      });
      if (!response.ok) {
        throw new AiServiceError("AI_SERVICE_ERROR", `AI service responded with status ${response.status}`);
      }
      const payload = await response.json();
      if (!isValidObservation(payload)) {
        throw new AiServiceError(
          "AI_SERVICE_ERROR",
          "AI service returned a malformed observation shape"
        );
      }
      return payload;
    } catch (err) {
      lastError = classifyError(err);
    }
  }

  throw (
    lastError ||
    new AiServiceError("AI_SERVICE_TIMEOUT", "AI validation exceeded the overall time budget")
  );
}

// ---------------------------------------------------------------------------
// Phase 5 Status Copilot (internal contract). The backend resolves and
// authorizes the application context and conversation history, then calls
// /copilot/chat. The AI service returns a grounded answer + citations or a
// safe refusal status — never a business decision, never database access.
// ---------------------------------------------------------------------------

const DEFAULT_COPILOT_TIMEOUT_MS = 120_000;
const DEFAULT_COPILOT_LLM_TIMEOUT_MS = 90_000;

// Run statuses the internal copilot contract allows (mirror of the AI service
// CopilotRunStatus enum). LLM_FAILED/LLM_TIMEOUT carry no answer and map to
// 502/504; every other status carries a safe persistable answer.
const COPILOT_RUN_STATUSES = new Set([
  "OK",
  "INPUT_REJECTED",
  "UNSUPPORTED_QUESTION",
  "MISSING_INFORMATION",
  "LLM_FAILED",
  "LLM_TIMEOUT",
]);

/**
 * Validates the fixed internal answer shape before anything is persisted
 * (same principle as isValidObservation, P8-D-06). A malformed response is a
 * service error and must never be trusted as data.
 */
function isValidCopilotAnswer(data) {
  return (
    Boolean(data) &&
    typeof data === "object" &&
    COPILOT_RUN_STATUSES.has(data.status) &&
    (data.answer === null || typeof data.answer === "string") &&
    Array.isArray(data.sources) &&
    data.sources.every(
      (source) =>
        source &&
        typeof source === "object" &&
        typeof source.title === "string" &&
        (source.document_name === undefined || typeof source.document_name === "string") &&
        (source.section === undefined || typeof source.section === "string") &&
        (source.reference === undefined || typeof source.reference === "string")
    )
  );
}

/**
 * One grounded copilot answer. Chat answers are user-facing latency, so this
 * performs a single attempt within one overall deadline (no retry loop).
 *
 * @param {{
 *   question: string,
 *   applicationContext?: object | null,
 *   conversationHistory?: Array<{sender_type: string, content: string, created_at?: string}>,
 *   baseUrl?: string,
 *   timeoutMs?: number,
 *   llmTimeoutMs?: number,
 * }} params
 */
async function askCopilot({
  question,
  applicationContext = null,
  conversationHistory = [],
  requestId = null,
  baseUrl = configuredBaseUrl(),
  timeoutMs = DEFAULT_COPILOT_TIMEOUT_MS,
  llmTimeoutMs = DEFAULT_COPILOT_LLM_TIMEOUT_MS,
}) {
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/copilot/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question,
        application_context: applicationContext,
        conversation_history: conversationHistory,
        llm_timeout_ms: llmTimeoutMs,
        ...(requestId ? { request_id: requestId } : {}),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      throw new AiServiceError("AI_SERVICE_ERROR", `AI service responded with status ${response.status}`);
    }
    const payload = await response.json();
    if (!isValidCopilotAnswer(payload)) {
      throw new AiServiceError("AI_SERVICE_ERROR", "AI service returned a malformed copilot answer shape");
    }
    return payload;
  } catch (err) {
    throw classifyError(err);
  }
}

module.exports = {
  AiServiceError,
  DEFAULT_OVERALL_TIMEOUT_MS,
  DEFAULT_ATTEMPTS,
  DEFAULT_LLM_TIMEOUT_MS,
  validateDocument,
  DEFAULT_COPILOT_TIMEOUT_MS,
  DEFAULT_COPILOT_LLM_TIMEOUT_MS,
  COPILOT_RUN_STATUSES,
  isValidCopilotAnswer,
  askCopilot,
};
