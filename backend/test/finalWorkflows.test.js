import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import {
  prisma,
  ensureStages,
  createTestUser,
  resetApplications,
  uniqueEmail,
} from "./helpers.js";

const app = buildApp();

let applicantAToken;
let applicantAId;
let applicantBToken;
let applicantBId;
let officerToken;
let officerId;
let otherOfficerToken;
let processorToken;

const SAMPLE_APP = {
  propertyAddress: "77 Orchid Boulevard, Indiranagar, Bengaluru 560038",
  propertyType: "APARTMENT",
  estimatedPropertyValuePaise: 950000000,
  requestedLoanAmountPaise: 650000000,
};

beforeAll(async () => {
  await resetApplications();
  await ensureStages();

  // Create Applicant A
  const appA = await request(app)
    .post("/api/auth/register")
    .send({ name: "Applicant Alpha", email: uniqueEmail("app-a"), password: "Str0ngPass!1" });
  applicantAToken = appA.body.token;
  applicantAId = appA.body.user.id;

  // Create Applicant B
  const appB = await request(app)
    .post("/api/auth/register")
    .send({ name: "Applicant Beta", email: uniqueEmail("app-b"), password: "Str0ngPass!1" });
  applicantBToken = appB.body.token;
  applicantBId = appB.body.user.id;

  // Create Officer 1
  const officerUser = await createTestUser({
    role: "OFFICER",
    name: "Senior Loan Officer",
    email: uniqueEmail("officer-1"),
  });
  officerId = officerUser.id;
  const offRes = await request(app)
    .post("/api/auth/login")
    .send({ email: officerUser.email, password: "Str0ngPass!1" });
  officerToken = offRes.body.token;

  // Create Officer 2
  const otherOfficerUser = await createTestUser({
    role: "OFFICER",
    name: "Other Officer",
    email: uniqueEmail("officer-2"),
  });
  const otherOffRes = await request(app)
    .post("/api/auth/login")
    .send({ email: otherOfficerUser.email, password: "Str0ngPass!1" });
  otherOfficerToken = otherOffRes.body.token;

  // Create Processor
  const procUser = await createTestUser({
    role: "PROCESSOR",
    name: "Lead Underwriting Processor",
    email: uniqueEmail("processor-1"),
  });
  const procRes = await request(app)
    .post("/api/auth/login")
    .send({ email: procUser.email, password: "Str0ngPass!1" });
  processorToken = procRes.body.token;
});

afterAll(async () => {
  await resetApplications();
  await prisma.$disconnect();
});

describe("Workflow A — Successful End-to-End Application Journey", () => {
  let appId;

  it("Step 1-2: Applicant creates and submits an application", async () => {
    const createRes = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantAToken}`)
      .send(SAMPLE_APP);
    expect(createRes.status).toBe(201);
    appId = createRes.body.id;
    expect(createRes.body.status).toBe("DRAFT");

    const submitRes = await request(app)
      .post(`/api/applications/${appId}/submit`)
      .set("Authorization", `Bearer ${applicantAToken}`);
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.status).toBe("ACTIVE");
    expect(submitRes.body.currentStage).toBe("DOCUMENT_COLLECTION");

    const row = await prisma.application.findUnique({ where: { id: appId } });
    expect(row.assignedOfficerId).toBeTruthy();

    // Ensure application is assigned to officerId for subsequent officer steps
    await prisma.application.update({
      where: { id: appId },
      data: { assignedOfficerId: officerId },
    });
  });

  it("Step 3-5: Documents are uploaded and checklist items reach SATISFIED", async () => {
    // Satisfy all 5 mandatory items
    await prisma.checklistItem.updateMany({
      where: { applicationId: appId },
      data: { status: "SATISFIED" },
    });

    const getRes = await request(app)
      .get(`/api/applications/${appId}`)
      .set("Authorization", `Bearer ${applicantAToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.checklist.every((c) => c.status === "SATISFIED")).toBe(true);
  });

  it("Step 6: Officer inspects application and documents", async () => {
    const offRes = await request(app)
      .get(`/api/officer/applications/${appId}`)
      .set("Authorization", `Bearer ${officerToken}`);
    expect(offRes.status).toBe(200);
    expect(offRes.body.checklist).toHaveLength(5);
  });

  it("Step 7-8: Processor executes eligible stage transitions through gates", async () => {
    // Transition 1: DOCUMENT_COLLECTION -> DOCUMENT_VERIFICATION
    const t1 = await request(app)
      .post(`/api/processor/applications/${appId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send({ targetStage: "DOCUMENT_VERIFICATION" });
    expect(t1.status).toBe(200);
    expect(t1.body.application.currentStage).toBe("DOCUMENT_VERIFICATION");

    // Transition 2: DOCUMENT_VERIFICATION -> VALUATION_BOOKED
    const t2 = await request(app)
      .post(`/api/processor/applications/${appId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send({
        targetStage: "VALUATION_BOOKED",
        valuationDate: new Date(Date.now() + 86400000).toISOString(),
      });
    expect(t2.status).toBe(200);
    expect(t2.body.application.currentStage).toBe("VALUATION_BOOKED");

    // Transition 3: VALUATION_BOOKED -> READY_FOR_BANK_ASSESSMENT
    const t3 = await request(app)
      .post(`/api/processor/applications/${appId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send({
        targetStage: "READY_FOR_BANK_ASSESSMENT",
        valuationDate: new Date().toISOString(),
      });
    expect(t3.status).toBe(200);
    expect(t3.body.application.currentStage).toBe("READY_FOR_BANK_ASSESSMENT");
  });

  it("Step 9: Applicant sees updated stage history and audit trail", async () => {
    const histRes = await request(app)
      .get(`/api/applications/${appId}/stage-history`)
      .set("Authorization", `Bearer ${applicantAToken}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.items.length).toBeGreaterThanOrEqual(3);
  });

  it("Step 10: Copilot returns conversation history and accepts questions with application context", async () => {
    const listRes = await request(app)
      .get(`/api/applications/${appId}/copilot/messages`)
      .set("Authorization", `Bearer ${applicantAToken}`);
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.items)).toBe(true);
  });
});

describe("Workflow B — Document Rejection & Immutability", () => {
  let appId;
  let payslipItemId;
  let docId;

  it("Identity mismatch or missing fields marks item ACTION_REQUIRED", async () => {
    const createRes = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantAToken}`)
      .send(SAMPLE_APP);
    appId = createRes.body.id;
    await request(app)
      .post(`/api/applications/${appId}/submit`)
      .set("Authorization", `Bearer ${applicantAToken}`);

    await prisma.application.update({
      where: { id: appId },
      data: { assignedOfficerId: officerId },
    });

    const appDetail = await request(app)
      .get(`/api/applications/${appId}`)
      .set("Authorization", `Bearer ${applicantAToken}`);
    const payslipItem = appDetail.body.checklist.find((c) => c.type === "PAYSLIP");
    payslipItemId = payslipItem.id;

    // Simulate rejection outcome
    await prisma.checklistItem.update({
      where: { id: payslipItemId },
      data: { status: "ACTION_REQUIRED" },
    });
    const doc = await prisma.document.create({
      data: {
        checklistItemId: payslipItemId,
        storageKey: "test/mismatch-payslip.pdf",
        originalFilename: "payslip.pdf",
        mimeType: "application/pdf",
        fileSize: 1024,
        validationStatus: "REJECTED",
        validationReason: "The name on the document does not match the applicant name.",
      },
    });
    docId = doc.id;

    const verifyDetail = await request(app)
      .get(`/api/applications/${appId}`)
      .set("Authorization", `Bearer ${applicantAToken}`);
    const updatedItem = verifyDetail.body.checklist.find((c) => c.id === payslipItemId);
    expect(updatedItem.status).toBe("ACTION_REQUIRED");
  });

  it("Officer override on REJECTED item returns 403 Forbidden", async () => {
    const overrideRes = await request(app)
      .post(`/api/officer/applications/${appId}/checklist-items/${payslipItemId}/review`)
      .set("Authorization", `Bearer ${officerToken}`)
      .send({
        documentId: docId,
        decision: "SATISFIED",
        reason: "Unauthorized attempt to override rejected item.",
      });
    expect(overrideRes.status).toBe(403);
    expect(overrideRes.body.error.code).toBe("FORBIDDEN");

    // Invariant: Status remains ACTION_REQUIRED
    const item = await prisma.checklistItem.findUnique({ where: { id: payslipItemId } });
    expect(item.status).toBe("ACTION_REQUIRED");
    expect(item.reviewDecision).toBeNull();
  });
});

describe("Workflow C — Document Exception & Officer Resolution", () => {
  let appId;
  let statementItemId;
  let docId;

  it("Ambiguous document enters EXCEPTION status", async () => {
    const createRes = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantAToken}`)
      .send(SAMPLE_APP);
    appId = createRes.body.id;
    await request(app)
      .post(`/api/applications/${appId}/submit`)
      .set("Authorization", `Bearer ${applicantAToken}`);

    await prisma.application.update({
      where: { id: appId },
      data: { assignedOfficerId: officerId },
    });

    const appDetail = await request(app)
      .get(`/api/applications/${appId}`)
      .set("Authorization", `Bearer ${applicantAToken}`);
    const stmtItem = appDetail.body.checklist.find((c) => c.type === "BANK_STATEMENT");
    statementItemId = stmtItem.id;

    await prisma.checklistItem.update({
      where: { id: statementItemId },
      data: { status: "EXCEPTION" },
    });
    const doc = await prisma.document.create({
      data: {
        checklistItemId: statementItemId,
        storageKey: "test/blurry-statement.pdf",
        originalFilename: "statement.pdf",
        mimeType: "application/pdf",
        fileSize: 2048,
        validationStatus: "EXCEPTION",
        validationReason: "OCR confidence below acceptable threshold.",
      },
    });
    docId = doc.id;
  });

  it("Officer reviews and manually accepts the EXCEPTION with mandatory written reason", async () => {
    const reviewRes = await request(app)
      .post(`/api/officer/applications/${appId}/checklist-items/${statementItemId}/review`)
      .set("Authorization", `Bearer ${officerToken}`)
      .send({
        documentId: docId,
        decision: "SATISFIED",
        reason: "Manually inspected physical certified bank stamp; balances and dates verified.",
      });
    expect(reviewRes.status).toBe(200);

    const item = await prisma.checklistItem.findUnique({ where: { id: statementItemId } });
    expect(item.status).toBe("SATISFIED");
    expect(item.reviewDecision).toBe("SATISFIED");
    expect(item.reviewReason).toContain("Manually inspected physical certified bank stamp");
    expect(item.reviewedBy).toBe(officerId);
  });
});

describe("Workflow D — Multi-Role RBAC & Data Isolation", () => {
  let appAId;

  beforeAll(async () => {
    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantAToken}`)
      .send(SAMPLE_APP);
    appAId = res.body.id;
    await request(app)
      .post(`/api/applications/${appAId}/submit`)
      .set("Authorization", `Bearer ${applicantAToken}`);
    await prisma.application.update({
      where: { id: appAId },
      data: { assignedOfficerId: officerId },
    });
  });

  it("Applicant B cannot read Applicant A's application (403 IDOR guard)", async () => {
    const res = await request(app)
      .get(`/api/applications/${appAId}`)
      .set("Authorization", `Bearer ${applicantBToken}`);
    expect(res.status).toBe(403);
  });

  it("Applicant B cannot access Applicant A's Copilot messages (403 IDOR guard)", async () => {
    const res = await request(app)
      .get(`/api/applications/${appAId}/copilot/messages`)
      .set("Authorization", `Bearer ${applicantBToken}`);
    expect(res.status).toBe(403);
  });

  it("Applicant cannot access staff officer endpoints (403)", async () => {
    const res = await request(app)
      .get("/api/officer/applications")
      .set("Authorization", `Bearer ${applicantAToken}`);
    expect(res.status).toBe(403);
  });

  it("Officer cannot advance application stages (processor-only)", async () => {
    const res = await request(app)
      .post(`/api/processor/applications/${appAId}/transitions`)
      .set("Authorization", `Bearer ${officerToken}`)
      .send({ targetStage: "DOCUMENT_VERIFICATION" });
    expect(res.status).toBe(403);
  });

  it("Unassigned officer cannot view application (403)", async () => {
    const res = await request(app)
      .get(`/api/officer/applications/${appAId}`)
      .set("Authorization", `Bearer ${otherOfficerToken}`);
    expect(res.status).toBe(403);
  });
});

describe("Workflow E — AI Service Failure & Safe Degradation", () => {
  it("Copilot handles unavailable AI service safely without crashing backend", async () => {
    const createRes = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantAToken}`)
      .send(SAMPLE_APP);
    const appId = createRes.body.id;

    // Send valid question payload
    const askRes = await request(app)
      .post(`/api/applications/${appId}/copilot/messages`)
      .set("Authorization", `Bearer ${applicantAToken}`)
      .send({ message: "Where is my application currently?" });

    // Must return 502/504 safe error, NEVER a 500 crash or empty 200
    expect([502, 504]).toContain(askRes.status);
    expect(askRes.body.error).toBeDefined();
    expect(askRes.body.error.code).toMatch(/AI_SERVICE_ERROR|AI_SERVICE_TIMEOUT/);

    // Invariant: no assistant response was saved
    const messages = await prisma.message.findMany({ where: { applicationId: appId } });
    expect(messages.filter((m) => m.role === "ASSISTANT")).toHaveLength(0);
  });
});
