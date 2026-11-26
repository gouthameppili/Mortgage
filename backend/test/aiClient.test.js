import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";

import http from "node:http";
import { validateDocument, AiServiceError } from "../src/services/aiClient.js";

let server;
let baseUrl;
let handler;
let requests = [];

beforeAll(async () => {
  server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      requests.push({ url: req.url, body: JSON.parse(body || "{}") });
      handler(req, res);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterEach(() => {
  requests = [];
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

const OBSERVATION = {
  extraction: { status: "OK" },
  masking: { status: "OK" },
  llm: { status: "OK", classification_confident: false },
};

function respond(status, payload, delayMs = 0) {
  handler = (req, res) => {
    setTimeout(() => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(payload));
    }, delayMs);
  };
}

describe("aiClient.validateDocument (real HTTP client)", () => {
  it("posts the internal contract shape and resolves the observation", async () => {
    respond(200, OBSERVATION);
    const result = await validateDocument({
      storagePath: "uploads/a/b/c.pdf",
      checklistType: "PAYSLIP",
      baseUrl,
      attempts: 1,
    });
    expect(result).toEqual(OBSERVATION);
    expect(requests).toHaveLength(1);
    expect(requests[0].url).toBe("/validate-document");
    expect(requests[0].body.storage_path).toBe("uploads/a/b/c.pdf");
    expect(requests[0].body.checklist_type).toBe("PAYSLIP");
    expect(typeof requests[0].body.llm_timeout_ms).toBe("number");
  });

  it("retries bounded times on service errors, then throws AI_SERVICE_ERROR", async () => {
    respond(500, { detail: "boom" });
    await expect(
      validateDocument({ storagePath: "uploads/a/b/c.pdf", checklistType: "PAYSLIP", baseUrl, attempts: 2 })
    ).rejects.toMatchObject({ code: "AI_SERVICE_ERROR", name: "AiServiceError" });
    expect(requests).toHaveLength(2); // bounded: exactly the approved attempt count
  });

  it("recovers when the first attempt fails and the second succeeds", async () => {
    let calls = 0;
    handler = (req, res) => {
      calls += 1;
      if (calls === 1) {
        res.writeHead(503);
        res.end("{}");
      } else {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(OBSERVATION));
      }
    };
    const result = await validateDocument({
      storagePath: "uploads/a/b/c.pdf",
      checklistType: "BANK_STATEMENT",
      baseUrl,
      attempts: 2,
    });
    expect(result).toEqual(OBSERVATION);
    expect(requests).toHaveLength(2);
  });

  it("retries a malformed observation shape, then throws AI_SERVICE_ERROR (P8-D-06)", async () => {
    respond(200, { extraction: { status: "OK" }, masking: { status: "OK" } }); // llm section missing
    await expect(
      validateDocument({ storagePath: "uploads/a/b/c.pdf", checklistType: "PAYSLIP", baseUrl, attempts: 2 })
    ).rejects.toMatchObject({ code: "AI_SERVICE_ERROR", name: "AiServiceError" });
    expect(requests).toHaveLength(2);
  });

  it("rejects an observation whose statuses are not contract values", async () => {
    respond(200, { extraction: { status: "GOLD" }, masking: { status: "OK" }, llm: { status: "OK", classification_confident: true } });
    await expect(
      validateDocument({ storagePath: "uploads/a/b/c.pdf", checklistType: "PAYSLIP", baseUrl, attempts: 1 })
    ).rejects.toMatchObject({ code: "AI_SERVICE_ERROR" });
  });

  it("rejects an observation with a non-boolean classification_confident", async () => {
    respond(200, { extraction: { status: "OK" }, masking: { status: "OK" }, llm: { status: "OK", classification_confident: "yes" } });
    await expect(
      validateDocument({ storagePath: "uploads/a/b/c.pdf", checklistType: "PAYSLIP", baseUrl, attempts: 1 })
    ).rejects.toMatchObject({ code: "AI_SERVICE_ERROR" });
  });

  it("enforces the overall time budget as AI_SERVICE_TIMEOUT (Docling time included)", async () => {
    respond(200, OBSERVATION, 800);
    const started = Date.now();
    await expect(
      validateDocument({
        storagePath: "uploads/a/b/c.pdf",
        checklistType: "PAYSLIP",
        baseUrl,
        overallTimeoutMs: 250,
        attempts: 2,
      })
    ).rejects.toMatchObject({ code: "AI_SERVICE_TIMEOUT" });
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it("fails fast with AI_SERVICE_ERROR when the service is unreachable", async () => {
    await expect(
      validateDocument({
        storagePath: "uploads/a/b/c.pdf",
        checklistType: "PAYSLIP",
        baseUrl: "http://127.0.0.1:9",
        attempts: 2,
        overallTimeoutMs: 5000,
      })
    ).rejects.toMatchObject({ code: "AI_SERVICE_ERROR" });
  });
});
