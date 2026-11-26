"use strict";

/**
 * Safe development seed (Phase 2 & Phase 7).
 * - Seeds the five approved workflow stages.
 * - Seeds staff and demo users.
 * Credentials: demo accounts use 'haven1234'.
 */

const prisma = require("../src/lib/prisma");
const { hashPassword } = require("../src/lib/passwords");
const env = require("../src/config/env");
const logger = require("../src/logger");

const STAGES = [
  { name: "APPLICATION_SUBMITTED", description: "The applicant has successfully submitted the application.", sequenceOrder: 1 },
  { name: "DOCUMENT_COLLECTION", description: "Applicant uploads the mandatory documents.", sequenceOrder: 2 },
  { name: "DOCUMENT_VERIFICATION", description: "Documents verified; all mandatory items must be SATISFIED to enter.", sequenceOrder: 3 },
  { name: "VALUATION_BOOKED", description: "Valuation booked and scheduled by the processing team.", sequenceOrder: 4 },
  { name: "READY_FOR_BANK_ASSESSMENT", description: "Valuation completed; ready for the bank's own assessment (not an approval).", sequenceOrder: 5 },
];

const DEMO_USERS = [
  { name: "Arjun Mehta", email: "arjun.mehta@haven.example.invalid", role: "APPLICANT" },
  { name: "Meera Shah", email: "meera.shah@haven.example.invalid", role: "APPLICANT" },
  { name: "Priya Nair", email: "priya.nair@haven.example.invalid", role: "APPLICANT" },
  { name: "Karthik Reddy", email: "karthik.reddy@haven.example.invalid", role: "APPLICANT" },
  { name: "Neha Sharma", email: "neha.sharma@haven.example.invalid", role: "OFFICER" },
  { name: "Vikram Rao", email: "vikram.rao@haven.example.invalid", role: "OFFICER" },
  { name: "Ananya Iyer", email: "ananya.iyer@haven.example.invalid", role: "PROCESSOR" },
  { name: "Rohan Desai", email: "rohan.desai@haven.example.invalid", role: "PROCESSOR" },
];

async function seedStages() {
  for (const stage of STAGES) {
    await prisma.stage.upsert({
      where: { name: stage.name },
      update: { description: stage.description, sequenceOrder: stage.sequenceOrder },
      create: stage,
    });
  }
}

async function seedStaffUser(email, password, role) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    logger.info({ role, email }, "seed user already exists; leaving untouched");
    return existing;
  }
  const passwordHash = await hashPassword(password);
  return prisma.user.create({ data: { name: role === "OFFICER" ? "Haven Officer" : "Haven Processor", email, passwordHash, role } });
}

async function seedDemoUsers() {
  const passwordHash = await hashPassword("haven1234");
  for (const u of DEMO_USERS) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { passwordHash, role: u.role, name: u.name },
      create: { name: u.name, email: u.email, passwordHash, role: u.role },
    });
    if (u.role === "APPLICANT") {
      await prisma.applicant.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          phone: "+91 98765 43210",
          address: "124 Marine Drive, Nariman Point, Mumbai 400021"
        }
      });
    }
  }
}

async function main() {
  await seedStages();
  logger.info({ count: STAGES.length }, "stages seeded");

  await seedStaffUser(env.SEED_OFFICER_EMAIL, env.SEED_OFFICER_PASSWORD, "OFFICER");
  await seedStaffUser(env.SEED_PROCESSOR_EMAIL, env.SEED_PROCESSOR_PASSWORD, "PROCESSOR");
  await seedDemoUsers();
  logger.info("staff and demo seed complete");
}

main()
  .catch((err) => {
    logger.error({ err }, "seed failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
