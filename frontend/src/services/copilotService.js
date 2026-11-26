/*
 * Status Copilot service (Phase 5) — the ONLY frontend service that talks to
 * the real Node backend. Copilot conversations must be real (authentic JWT
 * auth, real persistence, real AI), so this service keeps its own backend
 * session token, separate from the approved mock demo session.
 *
 * Endpoints (approved OpenAPI contract):
 *   POST /api/auth/login          -> connect a real backend account
 *   POST /api/auth/register       -> create one (public registration)
 *   GET  /api/applications/{id}/copilot/messages?page&pageSize
 *   POST /api/applications/{id}/copilot/messages { message }
 */

import { apiRequest, getAuthToken } from "./apiClient";

const TOKEN_KEY = "haven.copilot.apiToken";

export function getStoredApiToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY) || getAuthToken();
  } catch {
    return null;
  }
}

export function setStoredApiToken(token) {
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // ignore storage failures in restrictive environments
  }
}

export function clearStoredApiToken() {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage failures in restrictive environments
  }
}

function requireToken() {
  const token = getStoredApiToken();
  if (!token) {
    const error = new Error("Connect the assistant to your Haven backend account first.");
    error.status = 401;
    error.payload = { error: { code: "UNAUTHENTICATED", message: error.message } };
    throw error;
  }
  return token;
}

/** On 401 the stored token is invalid/expired: drop it so the panel shows
 * the connect step again on the next interaction. */
function handleAuthFailure(err) {
  if (err && err.status === 401) clearStoredApiToken();
  throw err;
}

export async function connectBackendAccount({ email, password }) {
  const data = await apiRequest("/auth/login", { method: "POST", body: { email, password } });
  setStoredApiToken(data.token);
  return data;
}

export async function registerBackendAccount({ name, email, password }) {
  const data = await apiRequest("/auth/register", { method: "POST", body: { name, email, password } });
  setStoredApiToken(data.token);
  return data;
}

export async function listConversation(applicationId, { page = 1, pageSize = 50 } = {}) {
  try {
    return await apiRequest(
      `/applications/${encodeURIComponent(applicationId)}/copilot/messages?page=${page}&pageSize=${pageSize}`,
      { token: requireToken() }
    );
  } catch (err) {
    return handleAuthFailure(err);
  }
}

export async function askCopilotQuestion(applicationId, message) {
  try {
    return await apiRequest(
      `/applications/${encodeURIComponent(applicationId)}/copilot/messages`,
      { method: "POST", body: { message }, token: requireToken() }
    );
  } catch (err) {
    return handleAuthFailure(err);
  }
}
