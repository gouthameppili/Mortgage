import prisma from "../src/lib/prisma.js";
import { hashPassword } from "../src/lib/passwords.js";
import { rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const TEST_UPLOAD_DIR = path.join(backendDir, "test", ".tmp-uploads");

/** Removes all test users (Applicant rows cascade with their User). */
export async function resetUsers() {
  await prisma.applicant.deleteMany();
  await prisma.user.deleteMany();
}

/** Removes uploaded test files (matches the UPLOAD_DIR set in test/setup.js). */
export async function resetUploads() {
  await rm(TEST_UPLOAD_DIR, { recursive: true, force: true });
}

/**
 * Deletes application-owned rows child-first (SQLite FKs are RESTRICT for
 * ChecklistItem/StageHistory/Notification -> Application).
 */
export async function resetApplications() {
  await prisma.notification.deleteMany();
  await prisma.message.deleteMany();
  await prisma.document.deleteMany();
  await prisma.checklistItem.deleteMany();
  await prisma.stageHistory.deleteMany();
  await prisma.application.deleteMany();
}

export async function resetAll() {
  await resetApplications();
  await resetUsers();
  await resetUploads();
}

/** Unique synthetic email for test isolation. */
export function uniqueEmail(prefix = "user") {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.example`;
}

const STAGE_SEED = [
  { name: "APPLICATION_SUBMITTED", description: "The applicant has successfully submitted the application.", sequenceOrder: 1 },
  { name: "DOCUMENT_COLLECTION", description: "Applicant uploads the mandatory documents.", sequenceOrder: 2 },
  { name: "DOCUMENT_VERIFICATION", description: "Documents verified; all mandatory items must be SATISFIED to enter.", sequenceOrder: 3 },
  { name: "VALUATION_BOOKED", description: "Valuation booked and scheduled by the processing team.", sequenceOrder: 4 },
  { name: "READY_FOR_BANK_ASSESSMENT", description: "Valuation completed; ready for the bank's own assessment (not an approval).", sequenceOrder: 5 },
];

/** Idempotent stage seed for the test database (mirrors scripts/seed.js). */
export async function ensureStages() {
  for (const stage of STAGE_SEED) {
    await prisma.stage.upsert({
      where: { name: stage.name },
      update: { description: stage.description, sequenceOrder: stage.sequenceOrder },
      create: stage,
    });
  }
}

/**
 * Creates a User of any role directly (public registration is APPLICANT-only;
 * staff accounts are seed data in production, fixtures in tests).
 */
export async function createTestUser({ role = "APPLICANT", name = "Test User", email, password = "Str0ngPass!1" } = {}) {
  const passwordHash = await hashPassword(password);
  return prisma.user.create({ data: { name, email, passwordHash, role } });
}

const VALID_APPLICATION = {
  propertyAddress: "42 Test Residency, Bengaluru 560001",
  propertyType: "APARTMENT",
  estimatedPropertyValuePaise: 800000000,
  requestedLoanAmountPaise: 500000000,
};

export { VALID_APPLICATION, TEST_UPLOAD_DIR };

export { prisma };
