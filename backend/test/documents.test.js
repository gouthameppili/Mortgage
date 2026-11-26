import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { buildApp } from "../src/app.js";
import storage from "../src/lib/storage.js";
import {
  prisma,
  ensureStages,
  createTestUser,
  resetAll,
  uniqueEmail,
} from "./helpers.js";

const app = buildApp();

/** Minimal valid PDF (signature-checked by the backend; content is parsed by the AI service only). */
const MINIMAL_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n" +
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n" +
    "xref\n0 4\ntrailer<</Size 4/Root 1 0 R>>\n%%EOF\n",
  "latin1"
);

let applicantToken;
let applicantId;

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
      propertyAddress: "42 Upload Street, Bengaluru 560001",
      propertyType: "APARTMENT",
      estimatedPropertyValuePaise: 800000000,
      requestedLoanAmountPaise: 500000000,
    });
  const submitted = await request(app)
    .post(`/api/applications/${created.body.id}/submit`)
    .set("Authorization", `Bearer ${registered.token}`);
  return { token: registered.token, userId: registered.user.id, application: submitted.body };
}

function checklistItemByType(application, type) {
  return application.checklist.find((item) => item.type === type);
}

beforeEach(async () => {
  await resetAll();
  await ensureStages();
  // Submission assigns a least-loaded OFFICER (P3-D-01); guarantee one exists
  // after every user reset.
  await createTestUser({ role: "OFFICER", name: "Fixture Officer", email: uniqueEmail("fixture-off") });
});

afterAll(async () => {
  await resetAll();
  await prisma.$disconnect();
});

describe("POST /api/applications/:applicationId/checklist-items/:checklistItemId/documents", () => {
  it("requires authentication (401 without a token)", async () => {
    const { application } = await createSubmittedApplication("Auth Applicant");
    const item = checklistItemByType(application, "PAYSLIP");
    const res = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .attach("file", MINIMAL_PDF, "payslip.pdf");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects officers and processors (403 FORBIDDEN)", async () => {
    const { application } = await createSubmittedApplication("Role Applicant");
    const item = checklistItemByType(application, "PAYSLIP");
    const officer = await createTestUser({ role: "OFFICER", name: "Officer Up", email: uniqueEmail("off") });
    const officerToken = (
      await request(app).post("/api/auth/login").send({ email: officer.email, password: "Str0ngPass!1" })
    ).body.token;
    const res = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .set("Authorization", `Bearer ${officerToken}`)
      .attach("file", MINIMAL_PDF, "payslip.pdf");
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("returns 404 for an unknown application", async () => {
    const { token } = await createSubmittedApplication("Missing App Applicant");
    const res = await request(app)
      .post(`/api/applications/does-not-exist/checklist-items/also-missing/documents`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", MINIMAL_PDF, "payslip.pdf");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("blocks cross-applicant uploads (403, IDOR)", async () => {
    const { application } = await createSubmittedApplication("Real Owner");
    const intruder = await registerApplicant("Intruder");
    const item = checklistItemByType(application, "PAYSLIP");
    const res = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .set("Authorization", `Bearer ${intruder.token}`)
      .attach("file", MINIMAL_PDF, "payslip.pdf");
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("returns 404 when the checklist item belongs to a different application", async () => {
    const first = await createSubmittedApplication("First Applicant");
    const second = await createSubmittedApplication("Second Applicant");
    const secondItem = checklistItemByType(second.application, "BANK_STATEMENT");
    const res = await request(app)
      .post(`/api/applications/${first.application.id}/checklist-items/${secondItem.id}/documents`)
      .set("Authorization", `Bearer ${first.token}`)
      .attach("file", MINIMAL_PDF, "bank-statement.pdf");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 400 when no file is attached", async () => {
    const { token, application } = await createSubmittedApplication("No File Applicant");
    const item = checklistItemByType(application, "PAYSLIP");
    const res = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects a non-PDF payload by signature, not extension (415)", async () => {
    const { token, application } = await createSubmittedApplication("Fake Pdf Applicant");
    const item = checklistItemByType(application, "PAYSLIP");
    const res = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", Buffer.from("this is definitely not a pdf"), "innocent.pdf");
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
    const rows = await prisma.document.findMany();
    expect(rows).toHaveLength(0);
  });

  it("rejects a file exceeding the 10 MB limit (413)", async () => {
    const { token, application } = await createSubmittedApplication("Big File Applicant");
    const item = checklistItemByType(application, "PAYSLIP");
    const oversize = Buffer.concat([MINIMAL_PDF, Buffer.alloc(10 * 1024 * 1024)]);
    const res = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", oversize, "huge.pdf");
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("FILE_TOO_LARGE");
    const rows = await prisma.document.findMany();
    expect(rows).toHaveLength(0);
  });

  it("stores a valid PDF, persists the attempt and returns the outcome (AI unavailable -> EXCEPTION)", async () => {
    const { token, application } = await createSubmittedApplication("Uploader Applicant");
    const item = checklistItemByType(application, "PAYSLIP");
    const res = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", MINIMAL_PDF, "payslip.pdf");

    expect(res.status).toBe(201);
    expect(res.body.document).toMatchObject({
      applicationId: application.id,
      checklistItemId: item.id,
      fileName: "payslip.pdf",
      mimeType: "application/pdf",
      validationResult: "EXCEPTION",
    });
    expect(res.body.document.reason).toBeTruthy();
    expect(res.body.checklistItem).toMatchObject({
      id: item.id,
      status: "EXCEPTION",
      latestDocumentId: res.body.document.id,
      latestValidationResult: "EXCEPTION",
    });
    expect(res.body.message).toBeTruthy();

    const row = await prisma.document.findUnique({ where: { id: res.body.document.id } });
    expect(row).not.toBeNull();
    expect(row.mimeType).toBe("application/pdf");
    expect(row.validationStatus).toBe("EXCEPTION");

    // The file is stored under the configured test upload directory and the
    // response never exposes a filesystem path.
    expect(await storage.storedFileExists(row.storageKey)).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain(".tmp-uploads");
    expect(JSON.stringify(res.body)).not.toContain(storage.storageRoot);
  });

  it("never marks a checklist item SATISFIED when AI validation fails", async () => {
    const { token, application } = await createSubmittedApplication("Failure Applicant");
    const item = checklistItemByType(application, "IDENTITY_PROOF");
    const res = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", MINIMAL_PDF, "identity.pdf");
    expect(res.status).toBe(201);
    expect(res.body.checklistItem.status).not.toBe("SATISFIED");
    expect(res.body.checklistItem.status).toBe("EXCEPTION");
  });

  it("preserves every upload attempt and keeps the latest document selection", async () => {
    const { token, application } = await createSubmittedApplication("Reuploader");
    const item = checklistItemByType(application, "ADDRESS_PROOF");

    const first = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", MINIMAL_PDF, "first.pdf");
    expect(first.status).toBe(201);

    const second = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", MINIMAL_PDF, "second.pdf");
    expect(second.status).toBe(201);

    const rows = await prisma.document.findMany({
      where: { checklistItemId: item.id },
      orderBy: { uploadedAt: "asc" },
    });
    expect(rows).toHaveLength(2);
    expect(rows[0].originalFilename).toBe("first.pdf");
    expect(rows[1].originalFilename).toBe("second.pdf");
    expect(await storage.storedFileExists(rows[0].storageKey)).toBe(true);
    expect(await storage.storedFileExists(rows[1].storageKey)).toBe(true);
    expect(second.body.checklistItem.latestDocumentId).toBe(rows[1].id);
  });

  it("locks a SATISFIED checklist item (409 CHECKLIST_ITEM_LOCKED, no Document row)", async () => {
    const { token, application } = await createSubmittedApplication("Locked Item Applicant");
    const item = checklistItemByType(application, "PURCHASE_AGREEMENT");
    await prisma.checklistItem.update({
      where: { id: item.id },
      data: { status: "SATISFIED" },
    });

    const res = await request(app)
      .post(`/api/applications/${application.id}/checklist-items/${item.id}/documents`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", MINIMAL_PDF, "agreement.pdf");
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CHECKLIST_ITEM_LOCKED");
    expect(await prisma.document.count()).toBe(0);
  });
});
