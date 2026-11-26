import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from "vitest";

import http from "node:http";
import request from "supertest";
import { buildApp } from "../src/app.js";
import {
  prisma,
  ensureStages,
  createTestUser,
  resetAll,
  uniqueEmail,
} from "./helpers.js";

const app = buildApp();

const MINIMAL_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n" +
    "trailer<</Root 1 0 R>>\n%%EOF\n",
  "latin1"
);

// ---------------------------------------------------------------------------
// Local mock AI service (real HTTP): the backend's genuine aiClient path is
// exercised against this server; the service URL is retargeted via env.
// ---------------------------------------------------------------------------
const SAVED_AI_SERVICE_URL = process.env.AI_SERVICE_URL;
let mockServer;
let mockBaseUrl;
let mockHandler;
let mockRequests = [];

beforeAll(async () => {
  mockServer = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      mockRequests.push({ url: req.url, body: JSON.parse(body || "{}") });
      mockHandler(req, res);
    });
  });
  await new Promise((resolve) => mockServer.listen(0, "127.0.0.1", resolve));
  mockBaseUrl = `http://127.0.0.1:${mockServer.address().port}`;
  process.env.AI_SERVICE_URL = mockBaseUrl;
});

function respondWith(payload, { status = 200, delayMs = 0 } = {}) {
  mockHandler = (req, res) => {
    setTimeout(() => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(typeof payload === "function" ? payload() : JSON.stringify(payload));
    }, delayMs);
  };
}

function failUnavailable() {
  // Close-over-nothing: reset handler to a hard connection error by pointing
  // the env at a closed port for this test.
  process.env.AI_SERVICE_URL = "http://127.0.0.1:9";
}

afterAll(async () => {
  process.env.AI_SERVICE_URL = SAVED_AI_SERVICE_URL;
  await new Promise((resolve) => mockServer.close(resolve));
  await resetAll();
  await prisma.$disconnect();
});

// ---------------------------------------------------------------------------
// Observation builders (fixed internal contract shapes)
// ---------------------------------------------------------------------------
let applicantToken;
let application;
let fixtureOfficer;

function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

function field(value, present = true) {
  return { present, value, evidence: value ? `snippet: ${value}` : null };
}

function observation({ extractionStatus = "OK", text = "", llmStatus = "OK", detected = null, confident = false, fields = {}, missing = [] } = {}) {
  return {
    extraction: {
      status: extractionStatus,
      method: "NATIVE_TEXT",
      page_count: 1,
      text,
      raw_text_chars: text.length,
      message: extractionStatus === "OK" ? null : `technical failure (${extractionStatus})`,
    },
    masking: {
      status: extractionStatus === "OK" ? "OK" : extractionStatus,
      masked_text: extractionStatus === "OK" ? "<MASKED>" : null,
      masked_text_chars: extractionStatus === "OK" ? 10 : null,
      pii_entity_types: ["PERSON"],
    },
    llm: {
      status: llmStatus,
      detected_document_type: detected,
      classification_confident: confident,
      fields,
      missing_fields: missing,
      attempts: 1,
      message: llmStatus === "OK" ? null : `technical failure (${llmStatus})`,
    },
  };
}

function payslipFields({ endDaysAgo = 10, spanDays = 30 } = {}) {
  return {
    employee_name: field("Arjun Mehta"),
    employer_name: field("Meridian Technologies Pvt. Ltd."),
    salary_period_start: field(isoDaysAgo(endDaysAgo + spanDays)),
    salary_period_end: field(isoDaysAgo(endDaysAgo)),
    gross_earnings: field("85000.00"),
    total_deductions: field("6780.00"),
    net_salary: field("78220.00"),
  };
}

function bankStatementFields({ endDaysAgo = 5, spanDays = 30 } = {}) {
  return {
    statement_period_start: field(isoDaysAgo(endDaysAgo + spanDays)),
    statement_period_end: field(isoDaysAgo(endDaysAgo)),
    opening_balance: field("1200.00"),
    closing_balance: field("1450.00"),
  };
}

// ---------------------------------------------------------------------------
// Application fixtures
// ---------------------------------------------------------------------------
async function createSubmittedApplication(name) {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name, email: uniqueEmail("app"), password: "Str0ngPass!1" });
  applicantToken = res.body.token;
  const created = await request(app)
    .post("/api/applications")
    .set("Authorization", `Bearer ${applicantToken}`)
    .send({
      propertyAddress: "9 Decision Road, Pune 411001",
      propertyType: "PLOT",
      estimatedPropertyValuePaise: 700000000,
      requestedLoanAmountPaise: 300000000,
    });
  const submitted = await request(app)
    .post(`/api/applications/${created.body.id}/submit`)
    .set("Authorization", `Bearer ${applicantToken}`);
  application = submitted.body;
  return application;
}

function itemId(type) {
  return application.checklist.find((item) => item.type === type).id;
}

async function upload(type, filename = "doc.pdf") {
  return request(app)
    .post(`/api/applications/${application.id}/checklist-items/${itemId(type)}/documents`)
    .set("Authorization", `Bearer ${applicantToken}`)
    .attach("file", MINIMAL_PDF, filename);
}

beforeEach(async () => {
  await resetAll();
  await ensureStages();
  fixtureOfficer = await createTestUser({ role: "OFFICER", name: "Fixture Officer", email: uniqueEmail("fixture-off") });
  await createSubmittedApplication("Arjun Mehta");
  process.env.AI_SERVICE_URL = mockBaseUrl;
  mockRequests = [];
  respondWith(observation()); // safe default; tests override
});

describe("upload decision integration (mock AI service over real HTTP)", () => {
  it("ACCEPTED payslip: identity matches, fields complete and fresh -> item SATISFIED", async () => {
    respondWith(
      observation({
        text: "Employee: Arjun Mehta\nEmployer: Meridian Technologies Pvt. Ltd.",
        detected: "PAYSLIP",
        confident: true,
        fields: payslipFields(),
      })
    );
    const res = await upload("PAYSLIP");
    expect(res.status).toBe(201);
    expect(res.body.document.validationResult).toBe("ACCEPTED");
    expect(res.body.document.detectedDocumentType).toBe("PAYSLIP");
    expect(res.body.checklistItem.status).toBe("SATISFIED");

    // Internal contract request shape sent to the AI service.
    expect(mockRequests).toHaveLength(1);
    expect(mockRequests[0].url).toBe("/validate-document");
    expect(mockRequests[0].body.checklist_type).toBe("PAYSLIP");
    expect(mockRequests[0].body.storage_path).toContain("uploads/");
    expect(mockRequests[0].body.storage_path).toContain(".pdf");

    const row = await prisma.document.findUnique({ where: { id: res.body.document.id } });
    expect(row.validationStatus).toBe("ACCEPTED");
    expect(row.detectedDocumentType).toBe("PAYSLIP");
    const item = await prisma.checklistItem.findUnique({ where: { id: itemId("PAYSLIP") } });
    expect(item.status).toBe("SATISFIED");
  });

  it("REJECTED payslip with missing required fields -> item ACTION_REQUIRED (approved decision #2)", async () => {
    const fields = payslipFields();
    delete fields.net_salary;
    respondWith(
      observation({ text: "Employee: Arjun Mehta", detected: "PAYSLIP", confident: true, fields, missing: ["net_salary"] })
    );
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("REJECTED");
    expect(res.body.document.reason).toContain("net_salary");
    expect(res.body.checklistItem.status).toBe("ACTION_REQUIRED");
  });

  it("REJECTED payslip missing the mandatory employee name (P8-D-03)", async () => {
    const fields = payslipFields();
    delete fields.employee_name;
    respondWith(
      observation({ text: "Employer: Meridian Technologies Pvt. Ltd.", detected: "PAYSLIP", confident: true, fields })
    );
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("REJECTED");
    expect(res.body.document.reason).toContain("employee_name");
    expect(res.body.checklistItem.status).toBe("ACTION_REQUIRED");
  });

  it("REJECTED payslip missing total deductions (P8-D-03)", async () => {
    const fields = payslipFields();
    delete fields.total_deductions;
    respondWith(
      observation({ text: "Employee: Arjun Mehta", detected: "PAYSLIP", confident: true, fields })
    );
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("REJECTED");
    expect(res.body.document.reason).toContain("total_deductions");
    expect(res.body.checklistItem.status).toBe("ACTION_REQUIRED");
  });

  it("REJECTED payslip whose amounts do not reconcile (P8-D-03 core arithmetic)", async () => {
    const fields = payslipFields();
    fields.net_salary = field("70000.00"); // 85000 - 6780 != 70000
    respondWith(
      observation({ text: "Employee: Arjun Mehta", detected: "PAYSLIP", confident: true, fields })
    );
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("REJECTED");
    expect(res.body.document.reason).toContain("do not reconcile");
    expect(res.body.checklistItem.status).toBe("ACTION_REQUIRED");
  });

  it("ACCEPTED payslip with optional breakdown fields that reconcile; absent breakdown never rejects", async () => {
    const fields = payslipFields();
    fields.basic_pay = field("34000.00");
    fields.hra = field("17000.00");
    fields.special_allowance = field("34000.00");
    fields.employee_pf = field("4080.00");
    fields.professional_tax = field("200.00");
    fields.tds = field("2500.00");
    respondWith(
      observation({ text: "Employee: Arjun Mehta", detected: "PAYSLIP", confident: true, fields })
    );
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("ACCEPTED");
    expect(res.body.checklistItem.status).toBe("SATISFIED");
  });

  it("REJECTED payslip when ALL deduction breakdown components are present but disagree (P8-D-03)", async () => {
    const fields = payslipFields();
    fields.employee_pf = field("4080.00");
    fields.professional_tax = field("200.00");
    fields.tds = field("1000.00"); // 5280 != 6780
    respondWith(
      observation({ text: "Employee: Arjun Mehta", detected: "PAYSLIP", confident: true, fields })
    );
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("REJECTED");
    expect(res.body.document.reason).toContain("deductions breakdown");
  });

  it("REJECTED stale payslip (35-day rule) -> item ACTION_REQUIRED (approved decision #4)", async () => {
    respondWith(
      observation({
        text: "Employee: Arjun Mehta",
        detected: "PAYSLIP",
        confident: true,
        fields: payslipFields({ endDaysAgo: 40 }),
      })
    );
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("REJECTED");
    expect(res.body.document.reason).toContain("35 days");
    expect(res.body.checklistItem.status).toBe("ACTION_REQUIRED");
  });

  it("REJECTED wrong document type with expected-document reason (C-16)", async () => {
    respondWith(
      observation({ text: "Employee: Arjun Mehta", detected: "BANK_STATEMENT", confident: true, fields: {} })
    );
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("REJECTED");
    expect(res.body.document.reason).toContain("bank statement");
    expect(res.body.document.reason).toContain("payslip");
    expect(res.body.checklistItem.status).toBe("ACTION_REQUIRED");
  });

  it("REJECTED payslip on clear identity mismatch (LLM never decides identity)", async () => {
    respondWith(
      observation({
        text: "Employee: Ravi Kumar\nEmployer: Meridian Technologies Pvt. Ltd.",
        detected: "PAYSLIP",
        confident: true,
        fields: payslipFields(),
      })
    );
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("REJECTED");
    expect(res.body.document.reason).toContain("clearly differs");
    expect(res.body.checklistItem.status).toBe("ACTION_REQUIRED");
  });

  it("EXCEPTION payslip on ambiguous identity (uncertainty, never a guess)", async () => {
    respondWith(
      observation({
        text: "Employee: A. Mehta",
        detected: "PAYSLIP",
        confident: true,
        fields: payslipFields(),
      })
    );
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("EXCEPTION");
    expect(res.body.checklistItem.status).toBe("EXCEPTION");
  });

  it("ACCEPTED bank statement: holder matches, full fresh period and balances present", async () => {
    respondWith(
      observation({
        text: "Account holder: Arjun Mehta\nDeccan Cooperative Test Bank",
        detected: "BANK_STATEMENT",
        confident: true,
        fields: bankStatementFields(),
      })
    );
    const res = await upload("BANK_STATEMENT");
    expect(res.body.document.validationResult).toBe("ACCEPTED");
    expect(res.body.checklistItem.status).toBe("SATISFIED");
  });

  it("REJECTED bank statement on clear holder mismatch", async () => {
    respondWith(
      observation({
        text: "Account holder: Ravi Kumar",
        detected: "BANK_STATEMENT",
        confident: true,
        fields: bankStatementFields(),
      })
    );
    const res = await upload("BANK_STATEMENT");
    expect(res.body.document.validationResult).toBe("REJECTED");
    expect(res.body.checklistItem.status).toBe("ACTION_REQUIRED");
  });

  it("EXCEPTION bank statement on ambiguous holder identity", async () => {
    respondWith(
      observation({
        text: "Account holder: A. Mehta",
        detected: "BANK_STATEMENT",
        confident: true,
        fields: bankStatementFields(),
      })
    );
    const res = await upload("BANK_STATEMENT");
    expect(res.body.document.validationResult).toBe("EXCEPTION");
    expect(res.body.checklistItem.status).toBe("EXCEPTION");
  });

  it("ACCEPTED bank statement with a short fresh period (P8-D-04: no minimum duration rule)", async () => {
    respondWith(
      observation({
        text: "Account holder: Arjun Mehta",
        detected: "BANK_STATEMENT",
        confident: true,
        fields: bankStatementFields({ spanDays: 5 }),
      })
    );
    const res = await upload("BANK_STATEMENT");
    expect(res.body.document.validationResult).toBe("ACCEPTED");
    expect(res.body.checklistItem.status).toBe("SATISFIED");
  });

  it("ACCEPTED identity proof on classification + presence only (no field rules)", async () => {
    respondWith(
      observation({
        text: "Government of India\nIdentity card for Arjun Mehta",
        detected: "IDENTITY_PROOF",
        confident: true,
        fields: {},
      })
    );
    const res = await upload("IDENTITY_PROOF");
    expect(res.body.document.validationResult).toBe("ACCEPTED");
    expect(res.body.checklistItem.status).toBe("SATISFIED");
  });

  it("EXCEPTION when the LLM cannot classify confidently", async () => {
    respondWith(observation({ text: "Employee: Arjun Mehta", detected: null, confident: false, fields: {} }));
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("EXCEPTION");
    expect(res.body.checklistItem.status).toBe("EXCEPTION");
  });

  it("EXCEPTION on LLM timeout and never SATISFIED", async () => {
    respondWith(observation({ text: "Employee: Arjun Mehta", llmStatus: "LLM_TIMEOUT" }));
    const res = await upload("PAYSLIP");
    expect(res.body.document.validationResult).toBe("EXCEPTION");
    expect(res.body.document.reason).toContain("timed out");
    expect(res.body.checklistItem.status).toBe("EXCEPTION");
  });

  it("EXCEPTION on every technical failure status and never SATISFIED", async () => {
    for (const status of ["EMPTY_EXTRACTION", "EXTRACTION_FAILED", "UNSUPPORTED_CONTENT", "OCR_FAILED", "MASKING_FAILED"]) {
      respondWith(observation({ extractionStatus: status }));
      const res = await upload("ADDRESS_PROOF", `${status}.pdf`);
      expect(res.body.document.validationResult).toBe("EXCEPTION");
      expect(res.body.checklistItem.status).not.toBe("SATISFIED");
    }
  });

  it("EXCEPTION fallback when the AI service is unavailable, attempt preserved", async () => {
    failUnavailable();
    const res = await upload("PURCHASE_AGREEMENT");
    expect(res.body.document.validationResult).toBe("EXCEPTION");
    expect(res.body.checklistItem.status).toBe("EXCEPTION");
    expect(res.body.document.reason).toContain("officer review");
    expect(await prisma.document.count({ where: { checklistItemId: itemId("PURCHASE_AGREEMENT") } })).toBe(1);
  });
});

describe("concurrent reupload during processing (HTTP level)", () => {
  it("a slow older validation never overwrites the outcome of a newer reupload", async () => {
    // Upload A's validation is held by the mock; upload B's resolves first.
    let validationCalls = 0;
    mockHandler = (req, res) => {
      validationCalls += 1;
      const isFirstValidation = validationCalls === 1;
      const payload = isFirstValidation
        ? observation({
            text: "Employee: Arjun Mehta",
            detected: "PAYSLIP",
            confident: true,
            fields: payslipFields(),
          }) // A: would be ACCEPTED
        : observation({ text: "Employee: Arjun Mehta", detected: null, confident: false }); // B: EXCEPTION
      const delay = isFirstValidation ? 600 : 0;
      setTimeout(() => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(payload));
      }, delay);
    };

    const item = itemId("PAYSLIP");
    const firstUpload = upload("PAYSLIP", "older.pdf");
    // Give the first upload time to store its row and start its (held) validation.
    await new Promise((resolve) => setTimeout(resolve, 150));
    const secondUpload = upload("PAYSLIP", "newer.pdf");

    const [first, second] = await Promise.all([firstUpload, secondUpload]);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    // Both attempts are preserved, each with its own result.
    const docs = await prisma.document.findMany({
      where: { checklistItemId: item },
      orderBy: { uploadedAt: "asc" },
    });
    expect(docs).toHaveLength(2);
    expect(docs[0].originalFilename).toBe("older.pdf");
    expect(docs[1].originalFilename).toBe("newer.pdf");
    expect(docs[0].validationStatus).toBe("ACCEPTED"); // older attempt's own result
    expect(docs[1].validationStatus).toBe("EXCEPTION"); // newer attempt decides

    // The newest attempt drives the item; the older ACCEPTED result must not
    // have marked it SATISFIED.
    const persisted = await prisma.checklistItem.findUnique({ where: { id: item } });
    expect(persisted.status).toBe("EXCEPTION");
  });
});

describe("stale-result and officer-review safeguards (service level)", () => {
  async function plantDocument(checklistItemId, uploadedAt) {
    const id = `doc-${uploadedAt.getTime()}-${Math.floor(Math.random() * 1e6)}`;
    return prisma.document.create({
      data: {
        id,
        checklistItemId,
        storageKey: `uploads/test/${id}.pdf`,
        originalFilename: `${id}.pdf`,
        mimeType: "application/pdf",
        fileSize: 1024,
        uploadedAt,
      },
    });
  }

  it("an older in-flight result never overwrites the checklist state of a newer upload", async () => {
    const documentService = (await import("../src/services/documentService.js")).default;
    const id = itemId("PAYSLIP");
    const now = Date.now();
    const older = await plantDocument(id, new Date(now - 10_000));
    const newer = await plantDocument(id, new Date(now));

    await documentService.persistOutcome(older, { id }, {
      validationStatus: "ACCEPTED",
      validationReason: "older attempt",
    });
    const afterOlder = await prisma.checklistItem.findUnique({ where: { id } });
    expect(afterOlder.status).toBe("PENDING"); // untouched by the stale attempt

    await documentService.persistOutcome(newer, { id }, {
      validationStatus: "ACCEPTED",
      validationReason: "newest attempt",
    });
    const afterNewer = await prisma.checklistItem.findUnique({ where: { id } });
    expect(afterNewer.status).toBe("SATISFIED");
  });

  it("a validation result never overrides a SATISFIED item (officer review stays)", async () => {
    const documentService = (await import("../src/services/documentService.js")).default;
    const id = itemId("BANK_STATEMENT");
    const doc = await plantDocument(id, new Date());
    await prisma.checklistItem.update({
      where: { id },
      data: { status: "SATISFIED", reviewedBy: fixtureOfficer.id, reviewedAt: new Date(), reviewReason: "officer ok", reviewDecision: "SATISFIED" },
    });

    await documentService.persistOutcome(doc, { id }, {
      validationStatus: "ACCEPTED",
      validationReason: "late result",
    });
    const item = await prisma.checklistItem.findUnique({ where: { id } });
    expect(item.status).toBe("SATISFIED");
    expect(item.reviewReason).toBe("officer ok");
  });
});
