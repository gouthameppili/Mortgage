import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import {
  prisma,
  ensureStages,
  createTestUser,
  resetApplications,
  resetUsers,
  uniqueEmail,
  VALID_APPLICATION,
} from "./helpers.js";

const app = buildApp();

let applicantToken;
let applicantId;
let processorToken;
let applicationId;

async function createAndSubmit() {
  const created = await request(app)
    .post("/api/applications")
    .set("Authorization", `Bearer ${applicantToken}`)
    .send(VALID_APPLICATION);
  const submitted = await request(app)
    .post(`/api/applications/${created.body.id}/submit`)
    .set("Authorization", `Bearer ${applicantToken}`);
  return submitted.body;
}

/** Uploads are Phase 4; tests satisfy checklist items directly (assisted setup). */
async function satisfyAllItems(applicationRowId) {
  await prisma.checklistItem.updateMany({
    where: { applicationId: applicationRowId },
    data: { status: "SATISFIED" },
  });
}

beforeAll(async () => {
  await resetApplications();
  await ensureStages();

  const email = uniqueEmail("tr-app");
  const registered = await request(app)
    .post("/api/auth/register")
    .send({ name: "Transition Applicant", email, password: "Str0ngPass!1" });
  applicantToken = registered.body.token;
  applicantId = registered.body.user.id;

  const processor = await createTestUser({
    role: "PROCESSOR",
    name: "Transition Processor",
    email: uniqueEmail("tr-proc"),
  });
  processorToken = (
    await request(app)
      .post("/api/auth/login")
      .send({ email: processor.email, password: "Str0ngPass!1" })
  ).body.token;

  // Submission assigns a least-loaded OFFICER (P3-D-01); guarantee one exists.
  await createTestUser({
    role: "OFFICER",
    name: "Transition Officer",
    email: uniqueEmail("tr-off"),
  });

  const submitted = await createAndSubmit();
  applicationId = submitted.id;
});

afterAll(async () => {
  await resetApplications();
  await prisma.$disconnect();
});

describe("DOCUMENT_COLLECTION -> DOCUMENT_VERIFICATION", () => {
  it("refuses the transition while mandatory items are outstanding", async () => {
    const res = await request(app)
      .post(`/api/processor/applications/${applicationId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send({ targetStage: "DOCUMENT_VERIFICATION" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("MANDATORY_ITEMS_OUTSTANDING");

    const verificationStage = await prisma.stage.findUnique({ where: { name: "DOCUMENT_VERIFICATION" } });
    const row = await prisma.application.findUnique({ where: { id: applicationId } });
    expect(row.currentStageId).not.toBe(verificationStage.id);
  });

  it("performs the transition once all mandatory items are SATISFIED", async () => {
    await satisfyAllItems(applicationId);

    const res = await request(app)
      .post(`/api/processor/applications/${applicationId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send({ targetStage: "DOCUMENT_VERIFICATION" });

    expect(res.status).toBe(200);
    expect(res.body.application.currentStage).toBe("DOCUMENT_VERIFICATION");
    expect(res.body.stageHistory).toMatchObject({
      applicationId,
      previousStage: "DOCUMENT_COLLECTION",
      newStage: "DOCUMENT_VERIFICATION",
    });
    expect(res.body.notification).toMatchObject({
      type: "STAGE_CHANGED",
      recipientUserId: applicantId,
      isRead: false,
      applicationId,
    });
  });

  it("wrote the StageHistory row and unread notification atomically", async () => {
    const history = await prisma.stageHistory.findMany({ where: { applicationId } });
    expect(history).toHaveLength(3);
    const notifications = await prisma.notification.findMany({ where: { applicationId } });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].isRead).toBe(false);
  });
});

describe("Valuation booking and completion", () => {
  const scheduled = { targetStage: "VALUATION_BOOKED", valuationDate: "2026-11-10T10:00:00.000Z" };
  const completed = { targetStage: "READY_FOR_BANK_ASSESSMENT", valuationDate: "2026-11-12T15:30:00.000Z" };

  it("books the valuation and stores the scheduled date", async () => {
    const res = await request(app)
      .post(`/api/processor/applications/${applicationId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send(scheduled);

    expect(res.status).toBe(200);
    expect(res.body.application.currentStage).toBe("VALUATION_BOOKED");
    expect(res.body.application.valuationDate).toBe("2026-11-10T10:00:00.000Z");
  });

  it("replaces the scheduled date with the completion date at READY_FOR_BANK_ASSESSMENT", async () => {
    const res = await request(app)
      .post(`/api/processor/applications/${applicationId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send(completed);

    expect(res.status).toBe(200);
    expect(res.body.application.currentStage).toBe("READY_FOR_BANK_ASSESSMENT");
    expect(res.body.application.valuationDate).toBe("2026-11-12T15:30:00.000Z");
  });

  it("does not mark READY_FOR_BANK_ASSESSMENT as an approval", async () => {
    const res = await request(app)
      .get(`/api/processor/applications/${applicationId}`)
      .set("Authorization", `Bearer ${processorToken}`);
    expect(res.body.status).toBe("ACTIVE");
  });
});

describe("Refused transitions", () => {
  let freshId;

  beforeAll(async () => {
    const submitted = await createAndSubmit();
    freshId = submitted.id;
  });

  it("refuses skipping ahead (DOCUMENT_COLLECTION -> READY_FOR_BANK_ASSESSMENT)", async () => {
    const res = await request(app)
      .post(`/api/processor/applications/${freshId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send({
        targetStage: "READY_FOR_BANK_ASSESSMENT",
        valuationDate: "2026-11-15T00:00:00.000Z",
      });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("STAGE_TRANSITION_NOT_ALLOWED");
  });

  it("refuses an unknown/unsupported transition target", async () => {
    const res = await request(app)
      .post(`/api/processor/applications/${freshId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send({ targetStage: "DOCUMENT_COLLECTION" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects extra fields on the DOCUMENT_VERIFICATION transition", async () => {
    const res = await request(app)
      .post(`/api/processor/applications/${freshId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send({ targetStage: "DOCUMENT_VERIFICATION", valuationDate: "2026-11-10T00:00:00.000Z" });
    expect(res.status).toBe(400);
  });

  it("requires valuationDate for VALUATION_BOOKED", async () => {
    const res = await request(app)
      .post(`/api/processor/applications/${freshId}/transitions`)
      .set("Authorization", `Bearer ${processorToken}`)
      .send({ targetStage: "VALUATION_BOOKED" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("refuses applicants with 403", async () => {
    const res = await request(app)
      .post(`/api/processor/applications/${freshId}/transitions`)
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({ targetStage: "DOCUMENT_VERIFICATION" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("refuses an unauthenticated caller with 401", async () => {
    const res = await request(app)
      .post(`/api/processor/applications/${freshId}/transitions`)
      .send({ targetStage: "DOCUMENT_VERIFICATION" });
    expect(res.status).toBe(401);
  });

  it("returns 404 for an unknown application", async () => {
    const res = await request(app)
      .post("/api/processor/applications/nonexistent-id/transitions")
      .set("Authorization", `Bearer ${processorToken}`)
      .send({ targetStage: "DOCUMENT_VERIFICATION" });
    expect(res.status).toBe(404);
  });
});

describe("Processor list and detail", () => {
  it("lists ACTIVE applications only, with readiness summaries", async () => {
    const res = await request(app)
      .get("/api/processor/applications")
      .set("Authorization", `Bearer ${processorToken}`);

    expect(res.status).toBe(200);
    for (const summary of res.body.items) {
      expect(summary.status).toBe("ACTIVE");
      expect(summary.applicantName).toBeTruthy();
      expect(typeof summary.outstandingMandatoryCount).toBe("number");
      expect(typeof summary.needsAttention).toBe("boolean");
    }
  });

  it("returns the processing detail with checklist for a submitted application", async () => {
    const submitted = await createAndSubmit();
    const res = await request(app)
      .get(`/api/processor/applications/${submitted.id}`)
      .set("Authorization", `Bearer ${processorToken}`);
    expect(res.status).toBe(200);
    expect(res.body.checklist).toHaveLength(5);
    expect(res.body.currentStage).toBe("DOCUMENT_COLLECTION");
  });

  it("refuses an applicant on processor endpoints", async () => {
    const res = await request(app)
      .get("/api/processor/applications")
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(403);
  });
});
