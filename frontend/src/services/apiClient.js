/*
 * Haven API Client — Real HTTP client for the Haven Node backend.
 * Provides unified request handling, JWT authorization headers, multipart uploads,
 * timeout controls, and structured ApiError mapping matching the OpenAPI envelope.
 */

const BASE_URL = (import.meta.env?.VITE_API_URL || "http://localhost:3000/api").replace(/\/+$/, "");
const TOKEN_KEY = "haven.apiToken";
const USER_KEY = "haven.user";

export function getAuthToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY) || window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token, persist = false) {
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
    if (persist) window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Ignore storage restrictions
  }
}

export function removeAuthToken() {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function getStoredUser() {
  try {
    const raw = window.sessionStorage.getItem(USER_KEY) || window.localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user, persist = false) {
  try {
    const raw = JSON.stringify(user);
    window.sessionStorage.setItem(USER_KEY, raw);
    if (persist) window.localStorage.setItem(USER_KEY, raw);
  } catch {
    // Ignore storage restrictions
  }
}

export function removeStoredUser() {
  try {
    window.sessionStorage.removeItem(USER_KEY);
    window.localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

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

async function errorFrom(response) {
  let code = "INTERNAL_ERROR";
  let message = `Request failed with status ${response.status}.`;
  let details;
  let requestId;
  try {
    const payload = await response.json();
    const error = payload?.error;
    if (error) {
      code = error.code ?? code;
      message = error.message ?? message;
      details = error.details;
      requestId = error.requestId;
    }
  } catch {
    // Non-JSON error body: keep the fallback message.
  }
  return new ApiError(response.status, code, message, details, requestId);
}

/**
 * Performs an HTTP request against the Haven backend and returns the parsed JSON.
 * Automatically injects the stored JWT token, handles FormData uploads, and maps errors.
 */
export async function apiRequest(path, { method = "GET", body, token, timeoutMs = 180000, headers = {} } = {}) {
  const activeToken = token || getAuthToken();
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const reqHeaders = {
    ...headers,
    ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
  };

  if (!isFormData && body !== undefined && !reqHeaders["Content-Type"]) {
    reqHeaders["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: reqHeaders,
      body: isFormData ? body : (body !== undefined ? JSON.stringify(body) : undefined),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err && (err.name === "TimeoutError" || err.name === "AbortError")) {
      throw new ApiError(504, "AI_SERVICE_TIMEOUT", "The request timed out. Please try again.");
    }
    throw new ApiError(502, "AI_SERVICE_ERROR", "Cannot reach the Haven service. Is the backend running?");
  }

  if (!response.ok) {
    throw await errorFrom(response);
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export function isLiveBackend() {
  if (typeof window !== "undefined") {
    if (window.__USE_MOCK_API__ === true) return false;
    if (window.__USE_REAL_BACKEND__ === true) return true;
  }
  if (import.meta.env?.VITE_USE_MOCK === "true") return false;
  if (import.meta.env?.MODE === "test") return false;
  return true;
}

export { BASE_URL };
