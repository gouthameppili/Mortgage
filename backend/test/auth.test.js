import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma, resetUsers, uniqueEmail } from "./helpers.js";
import request from "supertest";
import { buildApp } from "../src/app.js";

const app = buildApp();

beforeAll(async () => {
  await resetUsers();
});

afterAll(async () => {
  await resetUsers();
  await prisma.$disconnect();
});

describe("Registration (POST /api/auth/register)", () => {
  it("registers an applicant with valid data and returns an AuthResponse without password data", async () => {
    const email = uniqueEmail("reg");
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test Applicant", email, password: "Str0ngPass!1" });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.tokenType).toBe("Bearer");
    expect(res.body.user).toMatchObject({ name: "Test Applicant", email, role: "APPLICANT" });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it("registers optional applicant profile fields (phone, dateOfBirth, address)", async () => {
    const email = uniqueEmail("prof");
    const res = await request(app).post("/api/auth/register").send({
      name: "Profile Applicant",
      email,
      password: "Str0ngPass!1",
      phone: "+911234567890",
      dateOfBirth: "1995-06-15",
      address: "12 Test Lane, Bengaluru",
    });
    expect(res.status).toBe(201);

    const row = await prisma.user.findUnique({ where: { email }, include: { applicant: true } });
    expect(row.applicant.phone).toBe("+911234567890");
    expect(row.applicant.address).toBe("12 Test Lane, Bengaluru");
    expect(row.applicant.dateOfBirth).toBeTruthy();
  });

  it("rejects invalid input with the approved VALIDATION_ERROR envelope and details", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "", email: "not-an-email", password: "short" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.requestId).toBeTruthy();
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toContain("name");
    expect(fields).toContain("email");
    expect(fields).toContain("password");
  });

  it("rejects fields not defined by the contract (additionalProperties: false)", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Role Forger",
      email: uniqueEmail("forge"),
      password: "Str0ngPass!1",
      role: "OFFICER",
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects duplicate registration with 409 CONFLICT", async () => {
    const email = uniqueEmail("dup");
    const first = await request(app)
      .post("/api/auth/register")
      .send({ name: "First", email, password: "Str0ngPass!1" });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post("/api/auth/register")
      .send({ name: "Second", email, password: "OtherPass!22" });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("CONFLICT");
  });

  it("stores the password as a bcrypt hash, never plaintext", async () => {
    const email = uniqueEmail("hash");
    const password = "Str0ngPass!1";
    await request(app).post("/api/auth/register").send({ name: "Hash User", email, password });

    const row = await prisma.user.findUnique({ where: { email } });
    expect(row.passwordHash).toBeTruthy();
    expect(row.passwordHash).not.toBe(password);
    expect(row.passwordHash.startsWith("$2")).toBe(true);
  });

  it("cannot create privileged roles through registration", async () => {
    const email = uniqueEmail("role");
    await request(app).post("/api/auth/register").send({ name: "R", email, password: "Str0ngPass!1" });
    const row = await prisma.user.findUnique({ where: { email } });
    expect(row.role).toBe("APPLICANT");
  });
});

describe("Login (POST /api/auth/login)", () => {
  let credentials;

  beforeAll(async () => {
    credentials = { email: uniqueEmail("login"), password: "Str0ngPass!1" };
    await request(app).post("/api/auth/register").send({ name: "Login User", ...credentials });
  });

  it("authenticates correct credentials and returns a signed JWT", async () => {
    const res = await request(app).post("/api/auth/login").send(credentials);
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.tokenType).toBe("Bearer");
    expect(res.body.user.email).toBe(credentials.email);
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it("rejects an incorrect password with 401 UNAUTHENTICATED", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: credentials.email, password: "WrongPassword!1" });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects an unknown email with the same 401 error (no user enumeration)", async () => {
    const wrong = await request(app)
      .post("/api/auth/login")
      .send({ email: credentials.email, password: "WrongPassword!1" });
    const unknown = await request(app)
      .post("/api/auth/login")
      .send({ email: "ghost@nowhere.test", password: "Whatever!123" });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe("UNAUTHENTICATED");
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });

  it("rejects malformed login bodies", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "not-an-email" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("issues a JWT with the configured 8-hour expiry", async () => {
    const res = await request(app).post("/api/auth/login").send(credentials);
    const payload = JSON.parse(Buffer.from(res.body.token.split(".")[1], "base64").toString());
    expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
    expect(payload.role).toBe("APPLICANT");
  });
});

describe("Current user (GET /api/auth/me)", () => {
  it("returns the authenticated identity from token claims", async () => {
    const email = uniqueEmail("me");
    const reg = await request(app)
      .post("/api/auth/register")
      .send({ name: "Me User", email, password: "Str0ngPass!1" });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${reg.body.token}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: "Me User", email, role: "APPLICANT" });
    expect(res.body.passwordHash).toBeUndefined();
  });

  it("rejects a missing token with 401", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects an invalid token with 401", async () => {
    const res = await request(app).get("/api/auth/me").set("Authorization", "Bearer not-a-real-token");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });
});

describe("Health (GET /api/health)", () => {
  it("returns basic liveness per the contract", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.timestamp).toBeTruthy();
  });
});

describe("Unknown routes", () => {
  it("returns the approved NOT_FOUND envelope", async () => {
    const res = await request(app).get("/api/definitely-not-a-route");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
