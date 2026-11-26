import { describe, it, expect, afterAll } from "vitest";
import { prisma, resetUsers, uniqueEmail } from "./helpers.js";

afterAll(async () => {
  await prisma.$disconnect();
});

describe("database (Prisma + SQLite)", () => {
  it("connects and answers a query", async () => {
    const stages = await prisma.stage.findMany({ orderBy: { sequenceOrder: "asc" } });
    // Seeded via scripts/seed.js against the dev DB; the test DB has its own state.
    expect(Array.isArray(stages)).toBe(true);
  });

  it("persists and retrieves a user (password stored as hash)", async () => {
    await resetUsers();
    const email = uniqueEmail("db");
    const created = await prisma.user.create({
      data: { name: "DB User", email, passwordHash: "$2b$10$abcdefghijklmnopqrstuv", role: "APPLICANT" },
    });
    const found = await prisma.user.findUnique({ where: { id: created.id } });
    expect(found).toBeTruthy();
    expect(found.email).toBe(email);
    expect(found.role).toBe("APPLICANT");
    await prisma.user.delete({ where: { id: created.id } });
    const gone = await prisma.user.findUnique({ where: { id: created.id } });
    expect(gone).toBeNull();
  });

  it("applies the approved schema (all ERD tables exist)", async () => {
    const tables = await prisma.$queryRawUnsafe(
      "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
    );
    const names = tables.map((t) => t.name);
    for (const t of [
      "User",
      "Applicant",
      "Stage",
      "Application",
      "StageHistory",
      "ChecklistItem",
      "Document",
      "Message",
      "Notification",
    ]) {
      expect(names, `missing table ${t}`).toContain(t);
    }
  });
});
