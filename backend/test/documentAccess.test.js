import { describe, it, expect, beforeEach, afterAll } from "vitest";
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
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n" +
    "trailer<</Root 1 0 R>>\n%%EOF\n",
  "latin1"
);

let ownerToken;
let ownerApplication;
let otherToken;
let officerToken;
let processorToken;

async function registerApplicant(name) {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name, email: uniqueEmail("app"), password: "Str0ngPass!1" });
  return res.body;
}

async function createSubmittedApplication(name) {
  const registered = await registerApplicant(name);
  const created = await request(app)
    .post("/api/applications")
    .set("Authorization", `Bearer ${registered.token}`)
    .send({
      propertyAddress: "7 Access Lane, Hyderabad 500001",
      propertyType: "VILLA",
      estimatedPropertyValuePaise: 900000000,
      requestedLoanAmountPaise: 400000000,
    });
  const submitted = await request(app)
    .post(`/api/applications/${created.body.id}/submit`)
    .set("Authorization", `Bearer ${registered.token}`);
  return { token: registered.token, application: submitted.body };
}

async function uploadDocument(token, applicationId, itemId, filename = "doc.pdf") {
  return request(app)
    .post(`/api/applications/${applicationId}/checklist-items/${itemId}/documents`)
    .set("Authorization", `Bearer ${token}`)
    .attach("file", MINIMAL_PDF, filename);
}

beforeEach(async () => {
  await resetAll();
  await ensureStages();
  await createTestUser({ role: "OFFICER", name: "Fixture Officer", email: uniqueEmail("fixture-off") });

  const owner = await createSubmittedApplication("Owner Applicant");
  const other = await createSubmittedApplication("Other Applicant");
  ownerToken = owner.token;
  ownerApplication = owner.application;
  otherToken = other.token;

  const officer = await createTestUser({ role: "OFFICER", name: "Assigned Officer", email: uniqueEmail("assigned-off") });
  officerToken = (
    await request(app).post("/api/auth/login").send({ email: officer.email, password: "Str0ngPass!1" })
  ).body.token;
  // Re-assign the application to the officer we hold credentials for.
  await prisma.application.update({
    where: { id: ownerApplication.id },
    data: { assignedOfficerId: officer.id },
  });

  const processor = await createTestUser({ role: "PROCESSOR", name: "Processor Fixture", email: uniqueEmail("proc") });
  processorToken = (
    await request(app).post("/api/auth/login").send({ email: processor.email, password: "Str0ngPass!1" })
  ).body.token;
});

afterAll(async () => {
  await resetAll();
  await prisma.$disconnect();
});

describe("GET /api/applications/:applicationId/documents", () => {
  it("requires authentication (401)", async () => {
    const res = await request(app).get(`/api/applications/${ownerApplication.id}/documents`);
    expect(res.status).toBe(401);
  });

  it("returns the owner's documents with validation outcomes (200)", async () => {
    const item = ownerApplication.checklist[0];
    const uploaded = await uploadDocument(ownerToken, ownerApplication.id, item.id, "evidence.pdf");
    expect(uploaded.status).toBe(201);

    const res = await request(app)
      .get(`/api/applications/${ownerApplication.id}/documents`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({
      applicationId: ownerApplication.id,
      checklistItemId: item.id,
      fileName: "evidence.pdf",
      mimeType: "application/pdf",
    });
    expect(res.body.items[0].id).toBe(uploaded.body.document.id);
  });

  it("returns an empty list when nothing has been uploaded", async () => {
    const res = await request(app)
      .get(`/api/applications/${ownerApplication.id}/documents`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
  });

  it("blocks other applicants (403) and unknown applications (404)", async () => {
    const stranger = await request(app)
      .get(`/api/applications/${ownerApplication.id}/documents`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(stranger.status).toBe(403);
    expect(stranger.body.error.code).toBe("FORBIDDEN");

    const missing = await request(app)
      .get("/api/applications/does-not-exist/documents")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(missing.status).toBe(404);
  });

  it("rejects officer and processor roles on the applicant listing route (403)", async () => {
    for (const token of [officerToken, processorToken]) {
      const res = await request(app)
        .get(`/api/applications/${ownerApplication.id}/documents`)
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(403);
    }
  });
});

describe("GET /api/documents/:documentId/file", () => {
  let documentId;

  beforeEach(async () => {
    const item = ownerApplication.checklist[0];
    const uploaded = await uploadDocument(ownerToken, ownerApplication.id, item.id, "access.pdf");
    expect(uploaded.status).toBe(201);
    documentId = uploaded.body.document.id;
  });

  it("serves the stored PDF to the owning applicant", async () => {
    const res = await request(app)
      .get(`/api/documents/${documentId}/file`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/pdf");
    expect(Buffer.compare(res.body, MINIMAL_PDF)).toBe(0);
    expect(res.headers["content-disposition"]).toContain("access.pdf");
  });

  it("serves the stored PDF to the assigned officer", async () => {
    const res = await request(app)
      .get(`/api/documents/${documentId}/file`)
      .set("Authorization", `Bearer ${officerToken}`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/pdf");
  });

  it("blocks other applicants (403), unassigned officers (403) and processors (403)", async () => {
    const stranger = await request(app)
      .get(`/api/documents/${documentId}/file`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(stranger.status).toBe(403);

    const unassignedOfficer = await createTestUser({
      role: "OFFICER",
      name: "Unassigned Officer",
      email: uniqueEmail("unassigned-off"),
    });
    const unassignedToken = (
      await request(app).post("/api/auth/login").send({ email: unassignedOfficer.email, password: "Str0ngPass!1" })
    ).body.token;
    const unassigned = await request(app)
      .get(`/api/documents/${documentId}/file`)
      .set("Authorization", `Bearer ${unassignedToken}`);
    expect(unassigned.status).toBe(403);

    const processor = await request(app)
      .get(`/api/documents/${documentId}/file`)
      .set("Authorization", `Bearer ${processorToken}`);
    expect(processor.status).toBe(403);
  });

  it("returns 404 for an unknown document", async () => {
    const missing = await request(app)
      .get("/api/documents/does-not-exist/file")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 404 (no path leak) when the database row exists but the file is missing on disk", async () => {
    await prisma.document.update({
      where: { id: documentId },
      data: { storageKey: "uploads/tampered/missing.pdf" },
    });
    const res = await request(app)
      .get(`/api/documents/${documentId}/file`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(JSON.stringify(res.body)).not.toContain("tampered");
  });
});
