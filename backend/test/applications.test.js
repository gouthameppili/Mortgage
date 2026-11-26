import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import {
  prisma,
  ensureStages,
  createTestUser,
  resetAll,
  resetApplications,
  uniqueEmail,
  VALID_APPLICATION,
} from "./helpers.js";

const app = buildApp();

let applicantToken;
let applicantId;
let otherToken;
let processorToken;

async function registerApplicant(name) {
  const email = uniqueEmail("app");
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name, email, password: "Str0ngPass!1" });
  return res.body;
}

beforeAll(async () => {
  await resetApplications();
  await ensureStages();

  const registered = await registerApplicant("Owner Applicant");
  applicantToken = registered.token;
  applicantId = registered.user.id;

  otherToken = (await registerApplicant("Other Applicant")).token;

  const processor = await createTestUser({
    role: "PROCESSOR",
    name: "Processor Fixture",
    email: uniqueEmail("proc"),
  });
  processorToken = (
    await request(app).post("/api/auth/login").send({
      email: processor.email,
      password: "Str0ngPass!1",
    })
  ).body.token;

  // Submission assigns a least-loaded OFFICER (P3-D-01); guarantee one exists.
  await createTestUser({
    role: "OFFICER",
    name: "Fixture Officer",
    email: uniqueEmail("fixture-off"),
  });
});

afterAll(async () => {
  await resetApplications();
  await prisma.$disconnect();
});

describe("Create application (POST /api/applications)", () => {
  it("creates a DRAFT application and returns the Application schema", async () => {
    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send(VALID_APPLICATION);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      applicantId: applicantId,
      propertyAddress: VALID_APPLICATION.propertyAddress,
      propertyType: "APARTMENT",
      estimatedPropertyValuePaise: 800000000,
      requestedLoanAmountPaise: 500000000,
      status: "DRAFT",
      currentStage: null,
      valuationDate: null,
    });
    expect(res.body.applicantName).toBeUndefined();
    expect(res.body.checklist).toBeUndefined();
  });

  it("rejects an invalid property type with VALIDATION_ERROR", async () => {
    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({ ...VALID_APPLICATION, propertyType: "CASTLE" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects non-integer paise amounts (paise precision rule)", async () => {
    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({ ...VALID_APPLICATION, requestedLoanAmountPaise: 500.5 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects unknown fields (additionalProperties: false)", async () => {
    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({ ...VALID_APPLICATION, status: "ACTIVE" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("refuses officers and processors (applicant-only endpoint)", async () => {
    const officer = await createTestUser({
      role: "OFFICER",
      name: "Role Test Officer",
      email: uniqueEmail("off"),
    });
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: officer.email, password: "Str0ngPass!1" });

    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${login.body.token}`)
      .send(VALID_APPLICATION);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });
});

describe("List applications (GET /api/applications)", () => {
  it("returns only the caller's own applications with summary fields", async () => {
    await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send(VALID_APPLICATION);

    const res = await request(app)
      .get("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`);

    expect(res.status).toBe(200);
    expect(res.body.page).toBe(1);
    expect(res.body.pageSize).toBe(20);
    expect(res.body.total).toBeGreaterThanOrEqual(1);
    const own = res.body.items.filter((a) => a.applicantId === applicantId);
    expect(own.length).toBeGreaterThanOrEqual(1);
    for (const summary of own) {
      expect(summary.applicantName).toBe("Owner Applicant");
      expect(summary.outstandingMandatoryCount).toBe(0);
      expect(summary.needsAttention).toBe(false);
    }
  });

  it("never lists another applicant's applications", async () => {
    const res = await request(app)
      .get("/api/applications")
      .set("Authorization", `Bearer ${otherToken}`);
    expect(res.body.items.every((a) => a.applicantId !== applicantId)).toBe(true);
  });

  it("supports pagination and clamps pageSize to the contract maximum", async () => {
    const res = await request(app)
      .get("/api/applications")
      .query({ page: 1, pageSize: 101 })
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(400);

    const ok = await request(app)
      .get("/api/applications")
      .query({ page: 1, pageSize: 2 })
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.pageSize).toBe(2);
    expect(ok.body.items.length).toBeLessThanOrEqual(2);
  });

  it("rejects an unauthenticated call", async () => {
    const res = await request(app).get("/api/applications");
    expect(res.status).toBe(401);
  });
});

describe("Get own application detail (GET /api/applications/:id)", () => {
  let draftId;

  beforeAll(async () => {
    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send(VALID_APPLICATION);
    draftId = res.body.id;
  });

  it("returns the full detail with an empty checklist while DRAFT", async () => {
    const res = await request(app)
      .get(`/api/applications/${draftId}`)
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(200);
    expect(res.body.checklist).toEqual([]);
    expect(res.body.applicantName).toBe("Owner Applicant");
  });

  it("refuses another applicant's application with 403 (IDOR protection)", async () => {
    const res = await request(app)
      .get(`/api/applications/${draftId}`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("returns 404 for an unknown application", async () => {
    const res = await request(app)
      .get("/api/applications/nonexistent-id")
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("Submit application (POST /api/applications/:id/submit)", () => {
  let draftId;

  beforeAll(async () => {
    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send(VALID_APPLICATION);
    draftId = res.body.id;
  });

  it("transitions DRAFT -> DOCUMENT_COLLECTION in one transaction", async () => {
    const res = await request(app)
      .post(`/api/applications/${draftId}/submit`)
      .set("Authorization", `Bearer ${applicantToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ACTIVE");
    expect(res.body.currentStage).toBe("DOCUMENT_COLLECTION");
    expect(res.body.checklist).toHaveLength(5);
    for (const item of res.body.checklist) {
      expect(item.status).toBe("PENDING");
      expect(item.isMandatory).toBe(true);
    }
    const types = res.body.checklist.map((c) => c.type);
    expect(types).toEqual(
      expect.arrayContaining([
        "PAYSLIP",
        "BANK_STATEMENT",
        "IDENTITY_PROOF",
        "ADDRESS_PROOF",
        "PURCHASE_AGREEMENT",
      ])
    );
    expect(res.body.outstandingMandatoryCount).toBe(5);
  });

  it("records exactly two StageHistory events (null->SUBMITTED->COLLECTION)", async () => {
    const res = await request(app)
      .get(`/api/applications/${draftId}/stage-history`)
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    // Newest first.
    expect(res.body.items[0]).toMatchObject({
      previousStage: "APPLICATION_SUBMITTED",
      newStage: "DOCUMENT_COLLECTION",
    });
    expect(res.body.items[1]).toMatchObject({ previousStage: null, newStage: "APPLICATION_SUBMITTED" });
    expect(res.body.items.every((h) => h.changedBy === applicantId)).toBe(true);
  });

  it("assigns an OFFICER at submission (working default for the assignment gap)", async () => {
    const row = await prisma.application.findUnique({ where: { id: draftId } });
    expect(row.assignedOfficerId).toBeTruthy();
    const officer = await prisma.user.findUnique({ where: { id: row.assignedOfficerId } });
    expect(officer.role).toBe("OFFICER");
  });

  it("refuses a second submission with 409", async () => {
    const res = await request(app)
      .post(`/api/applications/${draftId}/submit`)
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
  });

  it("refuses submission of someone else's application with 403", async () => {
    const res = await request(app)
      .post(`/api/applications/${draftId}/submit`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(res.status).toBe(403);
  });

  it("refuses submission of an unknown application with 404", async () => {
    const res = await request(app)
      .post("/api/applications/nonexistent-id/submit")
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(404);
  });

  it("keeps concurrent submissions of the same application consistent", async () => {
    const create = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send(VALID_APPLICATION);
    const id = create.body.id;

    const [first, second] = await Promise.all([
      request(app).post(`/api/applications/${id}/submit`).set("Authorization", `Bearer ${applicantToken}`),
      request(app).post(`/api/applications/${id}/submit`).set("Authorization", `Bearer ${applicantToken}`),
    ]);

    // Exactly one submission wins; the loser is refused without partial state.
    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 409]);

    // One full submission: 2 history events, 5 checklist items, one assignment.
    expect(await prisma.stageHistory.count({ where: { applicationId: id } })).toBe(2);
    expect(await prisma.checklistItem.count({ where: { applicationId: id } })).toBe(5);
    const row = await prisma.application.findUnique({ where: { id } });
    expect(row.status).toBe("ACTIVE");
    expect(row.assignedOfficerId).toBeTruthy();
  });
});

describe("Stage history access control (GET /api/applications/:id/stage-history)", () => {
  let applicationId;

  beforeAll(async () => {
    const create = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send(VALID_APPLICATION);
    await request(app)
      .post(`/api/applications/${create.body.id}/submit`)
      .set("Authorization", `Bearer ${applicantToken}`);
    applicationId = create.body.id;
  });

  it("allows the owning applicant", async () => {
    const res = await request(app)
      .get(`/api/applications/${applicationId}/stage-history`)
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThanOrEqual(2);
  });

  it("allows any processor", async () => {
    const res = await request(app)
      .get(`/api/applications/${applicationId}/stage-history`)
      .set("Authorization", `Bearer ${processorToken}`);
    expect(res.status).toBe(200);
  });

  it("refuses another applicant with 403", async () => {
    const res = await request(app)
      .get(`/api/applications/${applicationId}/stage-history`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(res.status).toBe(403);
  });

  it("refuses an officer not assigned to the application with 403", async () => {
    const unassigned = await createTestUser({
      role: "OFFICER",
      name: "Unassigned Officer",
      email: uniqueEmail("off2"),
    });
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: unassigned.email, password: "Str0ngPass!1" });
    const res = await request(app)
      .get(`/api/applications/${applicationId}/stage-history`)
      .set("Authorization", `Bearer ${login.body.token}`);
    expect(res.status).toBe(403);
  });

  it("returns 404 for an unknown application", async () => {
    const res = await request(app)
      .get("/api/applications/nonexistent-id/stage-history")
      .set("Authorization", `Bearer ${processorToken}`);
    expect(res.status).toBe(404);
  });
});

describe("Submission safe failure (no eligible officer, P3-D-01)", () => {
  it("rolls back fully and keeps the application a retryable DRAFT when no officer exists", async () => {
    // Temporarily remove every officer (eligibility = role OFFICER; the data
    // model has no further active/eligibility flag).
    await prisma.user.deleteMany({ where: { role: "OFFICER" } });

    const create = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send(VALID_APPLICATION);
    const id = create.body.id;

    const res = await request(app)
      .post(`/api/applications/${id}/submit`)
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");

    // Nothing was partially written: the transaction rolled back completely.
    const row = await prisma.application.findUnique({ where: { id } });
    expect(row.status).toBe("DRAFT");
    expect(row.currentStageId).toBeNull();
    expect(row.assignedOfficerId).toBeNull();
    expect(await prisma.stageHistory.count({ where: { applicationId: id } })).toBe(0);
    expect(await prisma.checklistItem.count({ where: { applicationId: id } })).toBe(0);
  });
});
