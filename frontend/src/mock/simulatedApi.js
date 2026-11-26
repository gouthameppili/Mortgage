export class ApiError extends Error {
  constructor(status, code, message, details = undefined, requestId = undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = {
      error: {
        code,
        message,
        ...(details ? { details } : {}),
        ...(requestId ? { requestId } : {}),
      },
    };
  }
}

export function toErrorInfo(err) {
  if (err && err.payload && err.payload.error) {
    return {
      status: err.status,
      code: err.payload.error.code,
      message: err.payload.error.message,
      details: err.payload.error.details ?? [],
    };
  }
  return {
    status: 500,
    code: "INTERNAL_ERROR",
    message: err && err.message ? err.message : "Something went wrong. Please try again.",
    details: [],
  };
}

const demoControl = { failNextRequest: false };

export function setFailNextRequest(value) {
  demoControl.failNextRequest = Boolean(value);
}

export function isFailNextRequest() {
  return demoControl.failNextRequest;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function latencyBounds(minLatencyMs, maxLatencyMs) {
  if (globalThis.__MOCK_LATENCY_MS__ === 0) return { min: 0, max: 5 };
  return { min: minLatencyMs, max: maxLatencyMs };
}

export async function mockRequest(run, { minLatencyMs = 250, maxLatencyMs = 650 } = {}) {
  const { min, max } = latencyBounds(minLatencyMs, maxLatencyMs);
  const latency = min + Math.random() * Math.max(0, max - min);
  await delay(latency);
  if (demoControl.failNextRequest) {
    demoControl.failNextRequest = false;
    throw new ApiError(500, "INTERNAL_ERROR", "Simulated API failure (demo control).");
  }
  return run();
}

export function paginate(items, page = 1, pageSize = 20) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    total: items.length,
  };
}

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function nowIso() {
  return new Date().toISOString();
}
