import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import {
  prisma,
  ensureStages,
  createTestUser,
  resetApplications,
  uniqueEmail,
  VALID_APPLICATION,
} from "./helpers.js";

const app = buildApp();

let applicantToken;
let officerToken;
let otherOfficerToken;
let applicationId;
let exceptionItemId;

/** Directly plants an EXCEPTION item + its latest document (AI service is Phase 4). */
async function plantExceptionItem(applicationRowId) {
  const item = await prisma.checklistItem.findFirst({
    where: { applicationId: applicationRowId, status: "PENDING" },
  });
  const doc = await prisma.document.create({
    data: {
      checklistItemId: item.id,
      storageKey: "uploads/test-exception.pdf",
      originalFilename: "payslip.pdf",
      mimeType: "application/pdf",
      fileSize: 1024,
      validationStatus: "EXCEPTION",
      validationReason: "AI validation service unavailable; manual review required",
      uploadedAt: new Date(),
    },
  });
  // The document pipeline sets the item status from the validation outcome.
  await prisma.checklistItem.update({
    where: { id: item.id },
    data: { status: "EXCEPTION" },
  });
  return { item, doc };
}

beforeAll(async () => {
  await resetApplications();
  await ensureStages();

  const applicantEmail = uniqueEmail("of-app");
  const registered = await request(app)
    .post("/api/auth/register")
    .send({ name: "Officer Test Applicant", email: applicantEmail, password: "Str0ngPass!1" });
  applicantToken = registered.body.token;

  const officer = await createTestUser({
    role: "OFFICER",
    name: "Assigned Officer",
    email: uniqueEmail("of-off"),
  });
  officerToken = (
    await request(app).post("/api/auth/login").send({ email: officer.email, password: "Str0ngPass!1" })
  ).body.token;

  const otherOfficer = await createTestUser({
    role: "OFFICER",
    name: "Other Officer",
    email: uniqueEmail("of-off2"),
  });
  otherOfficerToken = (
    await request(app).post("/api/auth/login").send({ email: otherOfficer.email, password: "Str0ngPass!1" })
  ).body.token;

  const created = await request(app)
    .post("/api/applications")
    .set("Authorization", `Bearer ${applicantToken}`)
    .send(VALID_APPLICATION);
  await request(app)
    .post(`/api/applications/${created.body.id}/submit`)
    .set("Authorization", `Bearer ${applicantToken}`);
  applicationId = created.body.id;

  const planted = await plantExceptionItem(applicationId);
  exceptionItemId = planted.item.id;
});

afterAll(async () => {
  await resetApplications();
  await prisma.$disconnect();
});

describe("Officer list (GET /api/officer/applications)", () => {
  it("lists only applications assigned to the officer", async () => {
    const res = await request(app)
      .get("/api/officer/applications")
      .set("Authorization", `Bearer ${officerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.items.some((a) => a.id === applicationId)).toBe(true);
    for (const summary of res.body.items) {
      const row = await prisma.application.findUnique({ where: { id: summary.id } });
      expect(row.assignedOfficerId).toBeTruthy();
    }
  });

  it("hides applications assigned to other officers", async () => {
    const res = await request(app)
      .get("/api/officer/applications")
      .set("Authorization", `Bearer ${otherOfficerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.items.some((a) => a.id === applicationId)).toBe(false);
  });

  it("refuses applicants and processors with 403", async () => {
    const res = await request(app)
      .get("/api/officer/applications")
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(403);
  });
});

describe("Officer detail (GET /api/officer/applications/:id)", () => {
  it("returns ApplicationDetail plus a documents array", async () => {
    const res = await request(app)
      .get(`/api/officer/applications/${applicationId}`)
      .set("Authorization", `Bearer ${officerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.checklist).toHaveLength(5);
    expect(Array.isArray(res.body.documents)).toBe(true);
    expect(res.body.documents).toHaveLength(1);
    expect(res.body.documents[0]).toMatchObject({
      fileName: "payslip.pdf",
      mimeType: "application/pdf",
      validationResult: "EXCEPTION",
    });
  });

  it("refuses an officer who is not assigned with 403", async () => {
    const res = await request(app)
      .get(`/api/officer/applications/${applicationId}`)
      .set("Authorization", `Bearer ${otherOfficerToken}`);
    expect(res.status).toBe(403);
  });

  it("refuses the applicant with 403", async () => {
    const res = await request(app)
      .get(`/api/officer/applications/${applicationId}`)
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(403);
  });

  it("returns 404 for an unknown application", async () => {
    const res = await request(app)
      .get("/api/officer/applications/nonexistent-id")
      .set("Authorization", `Bearer ${officerToken}`);
    expect(res.status).toBe(404);
  });
});

describe("Officer review (POST .../checklist-items/:id/review)", () => {
  it("validates the request shape before any business rule", async () => {
    const res = await request(app)
      .post(`/api/officer/applications/${applicationId}/checklist-items/${exceptionItemId}/review`)
      .set("Authorization", `Bearer ${officerToken}`)
      .send({ decision: "SATISFIED" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("resolves the EXCEPTION item with SATISFIED and audit fields", async () => {
    const doc = await prisma.document.findFirst({
      where: { checklistItemId: exceptionItemId },
      orderBy: { uploadedAt: "desc" },
    });

    const res = await request(app)
      .post(`/api/officer/applications/${applicationId}/checklist-items/${exceptionItemId}/review`)
      .set("Authorization", `Bearer ${officerToken}`)
      .send({ documentId: doc.id, decision: "SATISFIED", reason: "Verified manually with employer" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: exceptionItemId,
      status: "SATISFIED",
      reviewDecision: "SATISFIED",
      reviewReason: "Verified manually with employer",
      reviewedDocumentId: doc.id,
    });
    expect(res.body.reviewedBy).toBeTruthy();
    expect(res.body.reviewedAt).toBeTruthy();

    const officerRow = await prisma.user.findFirst({ where: { role: "OFFICER", name: "Assigned Officer" } });
    expect(res.body.reviewedBy).toBe(officerRow.id);
  });

  it("refuses reviewing the same item again (EXCEPTION items only)", async () => {
    const doc = await prisma.document.findFirst({
      where: { checklistItemId: exceptionItemId },
      orderBy: { uploadedAt: "desc" },
    });
    const res = await request(app)
      .post(`/api/officer/applications/${applicationId}/checklist-items/${exceptionItemId}/review`)
      .set("Authorization", `Bearer ${officerToken}`)
      .send({ documentId: doc.id, decision: "ACTION_REQUIRED", reason: "Second review attempt" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("REVIEW_NOT_ALLOWED");
  });

  it("refuses a stale documentId when the applicant re-uploaded (STALE_DOCUMENT)", async () => {
    const planted = await plantExceptionItem(applicationId);
    const newerDoc = await prisma.document.create({
      data: {
        checklistItemId: planted.item.id,
        storageKey: "uploads/test-exception-2.pdf",
        originalFilename: "payslip-v2.pdf",
        mimeType: "application/pdf",
        fileSize: 2048,
        validationStatus: "EXCEPTION",
        validationReason: "AI validation service unavailable; manual review required",
        uploadedAt: new Date(),
      },
    });
    // Review cites the OLD document while a newer one exists.
    const oldDoc = await prisma.document.findFirst({
      where: { checklistItemId: planted.item.id, id: { not: newerDoc.id } },
    });
    const res = await request(app)
      .post(`/api/officer/applications/${applicationId}/checklist-items/${planted.item.id}/review`)
      .set("Authorization", `Bearer ${officerToken}`)
      .send({ documentId: oldDoc.id, decision: "SATISFIED", reason: "Looking at the wrong version" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("STALE_DOCUMENT");
  });

  it("GTC-013 (P8-D-01): officer cannot override a REJECTED result to SATISFIED (403; rejected HVA-003 bank-statement mismatch scenario, no AI rerun)", async () => {
    // Real post-validation state of a clear AI rejection (approved mapping:
    // REJECTED document -> item ACTION_REQUIRED). State is planted directly;
    // the AI pipeline is never rerun.
    const planted = await plantExceptionItem(applicationId);
    await prisma.document.update({
      where: { id: planted.doc.id },
      data: { validationStatus: "REJECTED", validationReason: "The name on the document clearly differs from the application holder" },
    });
    await prisma.checklistItem.update({
      where: { id: planted.item.id },
      data: { status: "ACTION_REQUIRED" },
    });

    const res = await request(app)
      .post(`/api/officer/applications/${applicationId}/checklist-items/${planted.item.id}/review`)
      .set("Authorization", `Bearer ${officerToken}`)
      .send({ documentId: planted.doc.id, decision: "SATISFIED", reason: "Trying to override a rejection" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");

    // The item remains in its rejected-derived state; nothing was changed.
    const item = await prisma.checklistItem.findUnique({ where: { id: planted.item.id } });
    expect(item.status).toBe("ACTION_REQUIRED");
    expect(item.reviewDecision).toBeNull();
    expect(item.reviewedBy).toBeNull();
    const doc = await prisma.document.findUnique({ where: { id: planted.doc.id } });
    expect(doc.validationStatus).toBe("REJECTED");
  });

  it("refuses an officer who is not assigned with 403", async () => {
    const planted = await plantExceptionItem(applicationId);
    const doc = await prisma.document.findFirst({
      where: { checklistItemId: planted.item.id },
      orderBy: { uploadedAt: "desc" },
    });
    const res = await request(app)
      .post(`/api/officer/applications/${applicationId}/checklist-items/${planted.item.id}/review`)
      .set("Authorization", `Bearer ${otherOfficerToken}`)
      .send({ documentId: doc.id, decision: "SATISFIED", reason: "Not my application" });
    expect(res.status).toBe(403);
  });

  it("refuses the applicant with 403", async () => {
    const planted = await plantExceptionItem(applicationId);
    const doc = await prisma.document.findFirst({
      where: { checklistItemId: planted.item.id },
      orderBy: { uploadedAt: "desc" },
    });
    const res = await request(app)
      .post(`/api/officer/applications/${applicationId}/checklist-items/${planted.item.id}/review`)
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({ documentId: doc.id, decision: "SATISFIED", reason: "Self-approval attempt" });
    expect(res.status).toBe(403);
  });

  it("returns 404 for an unknown checklist item", async () => {
    const res = await request(app)
      .post(`/api/officer/applications/${applicationId}/checklist-items/nonexistent/review`)
      .set("Authorization", `Bearer ${officerToken}`)
      .send({ documentId: "whatever", decision: "SATISFIED", reason: "Ghost item" });
    expect(res.status).toBe(404);
  });

  it("does not advance the application stage after a decision", async () => {
    const row = await prisma.application.findUnique({ where: { id: applicationId } });
    expect(row.currentStageId).toBeTruthy();
    const stage = await prisma.stage.findUnique({ where: { id: row.currentStageId } });
    expect(stage.name).toBe("DOCUMENT_COLLECTION");
  });
});