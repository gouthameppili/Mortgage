import { describe, it, expect, afterAll } from "vitest";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { authenticate } from "../src/middleware/authenticate.js";
import { requireRoles } from "../src/middleware/authorize.js";
import { errorHandler } from "../src/middleware/errors.js";
import { prisma, resetUsers, uniqueEmail } from "./helpers.js";

const SECRET = process.env.JWT_SECRET;

// Test-only mini app using the real middleware stack (no product routes).
function miniApp() {
  const app = express();
  app.use(express.json());
  app.get("/protected", authenticate, requireRoles("OFFICER"), (req, res) => {
    res.json({ user: req.user });
  });
  app.use(errorHandler);
  return app;
}

afterAll(async () => {
  await prisma.$disconnect();
});

describe("authenticate middleware", () => {
  const app = miniApp();

  it("rejects a missing token", async () => {
    const res = await request(app).get("/protected");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects a malformed Authorization header (no Bearer scheme)", async () => {
    const token = jwt.sign({ sub: "x", role: "APPLICANT" }, SECRET);
    const res = await request(app).get("/protected").set("Authorization", `Token ${token}`);
    expect(res.status).toBe(401);
  });

  it("rejects an invalid token (bad signature)", async () => {
    const forged = jwt.sign({ sub: "x", role: "OFFICER" }, "not-the-real-secret");
    const res = await request(app).get("/protected").set("Authorization", `Bearer ${forged}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects an expired token", async () => {
    const expired = jwt.sign(
      { sub: "x", role: "OFFICER", exp: Math.floor(Date.now() / 1000) - 120 },
      SECRET
    );
    const res = await request(app).get("/protected").set("Authorization", `Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("establishes identity and role from valid token claims", async () => {
    const token = jwt.sign({ sub: "user-123", role: "OFFICER" }, SECRET);
    const res = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: "user-123", role: "OFFICER" });
  });
});

describe("requireRoles middleware", () => {
  const app = miniApp();

  it("allows an authenticated user with the required role", async () => {
    const token = jwt.sign({ sub: "off-1", role: "OFFICER" }, SECRET);
    const res = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it("rejects an authenticated user with a disallowed role (403)", async () => {
    const token = jwt.sign({ sub: "app-1", role: "APPLICANT" }, SECRET);
    const res = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("does not trust a role supplied in the request body or query", async () => {
    const applicantToken = jwt.sign({ sub: "app-2", role: "APPLICANT" }, SECRET);
    const res = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${applicantToken}`)
      .query({ role: "OFFICER" })
      .send({ role: "OFFICER" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });
});

describe("registration cannot grant roles (end-to-end)", () => {
  it("a registered user's JWT role comes only from the stored role", async () => {
    const { buildApp } = await import("../src/app.js");
    const app = buildApp();
    await resetUsers();
    const email = uniqueEmail("rolee2e");
    const reg = await request(app)
      .post("/api/auth/register")
      .send({ name: "E2E Role", email, password: "Str0ngPass!1" });
    const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${reg.body.token}`);
    expect(me.body.role).toBe("APPLICANT");
    const row = await prisma.user.findUnique({ where: { email } });
    expect(row.role).toBe("APPLICANT");
  });
});
