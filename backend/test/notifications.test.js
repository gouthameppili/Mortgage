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
let applicantId;
let otherToken;
let processorToken;
let applicationId;
let notificationId;

beforeAll(async () => {
  await resetApplications();
  await ensureStages();

  const email = uniqueEmail("nt-app");
  const registered = await request(app)
    .post("/api/auth/register")
    .send({ name: "Notification Applicant", email, password: "Str0ngPass!1" });
  applicantToken = registered.body.token;
  applicantId = registered.body.user.id;

  otherToken = (
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Other Applicant", email: uniqueEmail("nt-app2"), password: "Str0ngPass!1" })
  ).body.token;

  const processor = await createTestUser({
    role: "PROCESSOR",
    name: "Notification Processor",
    email: uniqueEmail("nt-proc"),
  });
  processorToken = (
    await request(app).post("/api/auth/login").send({ email: processor.email, password: "Str0ngPass!1" })
  ).body.token;

  // Submission assigns a least-loaded OFFICER (P3-D-01); guarantee one exists.
  await createTestUser({
    role: "OFFICER",
    name: "Notification Officer",
    email: uniqueEmail("nt-off"),
  });

  const created = await request(app)
    .post("/api/applications")
    .set("Authorization", `Bearer ${applicantToken}`)
    .send(VALID_APPLICATION);
  await request(app)
    .post(`/api/applications/${created.body.id}/submit`)
    .set("Authorization", `Bearer ${applicantToken}`);
  applicationId = created.body.id;

  // Produce a stage-change notification via the processor transition flow.
  await prisma.checklistItem.updateMany({
    where: { applicationId },
    data: { status: "SATISFIED" },
  });
  const transition = await request(app)
    .post(`/api/processor/applications/${applicationId}/transitions`)
    .set("Authorization", `Bearer ${processorToken}`)
    .send({ targetStage: "DOCUMENT_VERIFICATION" });
  expect(transition.status).toBe(200);
  notificationId = transition.body.notification.id;
});

afterAll(async () => {
  await resetApplications();
  await prisma.$disconnect();
});

describe("List notifications (GET /api/notifications)", () => {
  it("returns the applicant's own stage-change notification, unread", async () => {
    const res = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThanOrEqual(1);
    const mine = res.body.items.find((n) => n.id === notificationId);
    expect(mine).toMatchObject({
      type: "STAGE_CHANGED",
      applicationId,
      isRead: false,
      recipientUserId: applicantId,
    });
    expect(mine.title).toBeTruthy();
    expect(mine.message).toBeTruthy();
  });

  it("never returns another applicant's notifications", async () => {
    const res = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${otherToken}`);
    expect(res.status).toBe(200);
    expect(res.body.items.some((n) => n.id === notificationId)).toBe(false);
  });

  it("rejects an unauthenticated call with 401", async () => {
    const res = await request(app).get("/api/notifications");
    expect(res.status).toBe(401);
  });

  it("rejects a processor with 403", async () => {
    const res = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${processorToken}`);
    expect(res.status).toBe(403);
  });
});

describe("Mark notification read (PATCH /api/notifications/:id)", () => {
  it("marks the recipient's own notification as read", async () => {
    const res = await request(app)
      .patch(`/api/notifications/${notificationId}`)
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({ isRead: true });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: notificationId, isRead: true });

    const row = await prisma.notification.findUnique({ where: { id: notificationId } });
    expect(row.isRead).toBe(true);
  });

  it("rejects a body that is not exactly {isRead: true}", async () => {
    const res = await request(app)
      .patch(`/api/notifications/${notificationId}`)
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({ isRead: false });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects unknown fields on the mark-read body", async () => {
    const res = await request(app)
      .patch(`/api/notifications/${notificationId}`)
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({ isRead: true, extra: "field" });
    expect(res.status).toBe(400);
  });

  it("refuses marking another applicant's notification with 403", async () => {
    const res = await request(app)
      .patch(`/api/notifications/${notificationId}`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ isRead: true });
    expect(res.status).toBe(403);
  });

  it("returns 404 for an unknown notification", async () => {
    const res = await request(app)
      .patch("/api/notifications/nonexistent-id")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({ isRead: true });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
