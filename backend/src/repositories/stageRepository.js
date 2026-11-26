"use strict";

const prisma = require("../lib/prisma");

/**
 * Stage lookup helpers. The five stages are seeded by scripts/seed.js; tests
 * seed them idempotently via test/helpers.js ensureStages().
 */
const STAGE_NAMES = [
  "APPLICATION_SUBMITTED",
  "DOCUMENT_COLLECTION",
  "DOCUMENT_VERIFICATION",
  "VALUATION_BOOKED",
  "READY_FOR_BANK_ASSESSMENT",
];

async function findByName(client, name) {
  const stage = await client.stage.findUnique({ where: { name } });
  if (!stage) {
    // Stages are seed data; a missing stage row means the seed has not run.
    const { ApiError } = require("../lib/errors");
    throw ApiError.internal(`Stage "${name}" is not seeded`);
  }
  return stage;
}

module.exports = { STAGE_NAMES, findByName };
