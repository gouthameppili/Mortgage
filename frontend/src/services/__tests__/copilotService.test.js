import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  askCopilotQuestion,
  clearStoredApiToken,
  connectBackendAccount,
  getStoredApiToken,
  listConversation,
  registerBackendAccount,
  setStoredApiToken,
} from "../copilotService";
import { ApiError, BASE_URL } from "../apiClient";

function jsonResponse(status, payload) {
  return {
    ok: status < 400,
    status,
    json: async () => payload,
  };
}

beforeEach(() => {
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("copilot token storage", () => {
  it("stores, reads and clears the backend session token", () => {
    expect(getStoredApiToken()).toBeNull();
    setStoredApiToken("jwt-abc");
    expect(getStoredApiToken()).toBe("jwt-abc");
    clearStoredApiToken();
    expect(getStoredApiToken()).toBeNull();
  });
});

describe("connectBackendAccount", () => {
  it("logs in against the real backend and stores the returned JWT", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(jsonResponse(200, { token: "jwt-1", tokenType: "Bearer", user: { id: "u1" } }))
    );
    vi.stubGlobal("fetch", fetchMock);

    const data = await connectBackendAccount({ email: "a@b.co", password: "Str0ngPass!1" });
    expect(data.token).toBe("jwt-1");
    expect(getStoredApiToken()).toBe("jwt-1");
    expect(fetchMock).toHaveBeenCalledWith(
      `${BASE_URL}/auth/login`,
      expect.objectContaining({ method: "POST" })
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toEqual({ email: "a@b.co", password: "Str0ngPass!1" });
  });

  it("surfaces the backend error envelope on failed logins", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(401, { error: { code: "UNAUTHENTICATED", message: "Invalid email or password" } })
        )
      )
    );
    await expect(
      connectBackendAccount({ email: "a@b.co", password: "wrong" })
    ).rejects.toMatchObject({ status: 401, payload: { error: { code: "UNAUTHENTICATED" } } });
    expect(getStoredApiToken()).toBeNull();
  });
});

describe("registerBackendAccount", () => {
  it("registers and stores the returned JWT", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(jsonResponse(201, { token: "jwt-2", user: { id: "u2" } })))
    );
    await registerBackendAccount({ name: "New User", email: "n@b.co", password: "Str0ngPass!1" });
    expect(getStoredApiToken()).toBe("jwt-2");
  });
});

describe("listConversation", () => {
  it("sends the Bearer token and returns the conversation page", async () => {
    setStoredApiToken("jwt-3");
    const fetchMock = vi.fn(() =>
      Promise.resolve(jsonResponse(200, { items: [], page: 1, pageSize: 50, total: 0 }))
    );
    vi.stubGlobal("fetch", fetchMock);

    const data = await listConversation("app-1");
    expect(data.total).toBe(0);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE_URL}/applications/app-1/copilot/messages?page=1&pageSize=50`);
    expect(init.headers.Authorization).toBe("Bearer jwt-3");
  });

  it("throws the unauthenticated error when no backend token exists", async () => {
    await expect(listConversation("app-1")).rejects.toMatchObject({ status: 401 });
  });

  it("clears the stored token on a 401 response", async () => {
    setStoredApiToken("expired-jwt");
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(jsonResponse(401, { error: { code: "UNAUTHENTICATED", message: "expired" } }))
      )
    );
    await expect(listConversation("app-1")).rejects.toMatchObject({ status: 401 });
    expect(getStoredApiToken()).toBeNull();
  });
});

describe("askCopilotQuestion", () => {
  it("posts the question and returns userMessage, assistantMessage, answer and sources", async () => {
    setStoredApiToken("jwt-4");
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        jsonResponse(200, {
          userMessage: { id: "m1", senderType: "APPLICANT", content: "What is LTV?" },
          assistantMessage: { id: "m2", senderType: "COPILOT", senderId: null, content: "It is the loan-to-value ratio." },
          answer: "It is the loan-to-value ratio.",
          sources: [{ title: "Mortgage Glossary", documentName: "03-mortgage-glossary.md" }],
        })
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await askCopilotQuestion("app-1", "What is LTV?");
    expect(response.answer).toContain("loan-to-value");
    expect(response.sources).toHaveLength(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE_URL}/applications/app-1/copilot/messages`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ message: "What is LTV?" });
    expect(init.headers.Authorization).toBe("Bearer jwt-4");
  });

  it("maps an unreachable backend to a 502-shaped error", async () => {
    setStoredApiToken("jwt-5");
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("fetch failed"))));
    await expect(askCopilotQuestion("app-1", "hi")).rejects.toMatchObject({
      status: 502,
      payload: { error: { code: "AI_SERVICE_ERROR" } },
    });
  });

  it("maps a request timeout to a 504-shaped error", async () => {
    setStoredApiToken("jwt-6");
    const timeoutError = new Error("aborted");
    timeoutError.name = "TimeoutError";
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(timeoutError)));
    await expect(askCopilotQuestion("app-1", "hi")).rejects.toMatchObject({
      status: 504,
      payload: { error: { code: "AI_SERVICE_TIMEOUT" } },
    });
  });
});

describe("ApiError envelope shape", () => {
  it("carries the approved error envelope for downstream rendering", () => {
    const error = new ApiError(403, "FORBIDDEN", "No access", undefined, "req-1");
    expect(error.payload.error).toMatchObject({
      code: "FORBIDDEN",
      message: "No access",
      requestId: "req-1",
    });
  });
});
