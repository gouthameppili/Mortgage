"use strict";

const prisma = require("../lib/prisma");

/**
 * Application data access. List queries include checklist items in the same
 * query so summary counts avoid N+1 patterns.
 */

const applicationInclude = {
  applicant: { select: { id: true, name: true, email: true } },
  currentStage: true,
  checklistItems: { orderBy: { createdAt: "asc" } },
};

const officerInclude = {
  ...applicationInclude,
  assignedOfficer: { select: { id: true, name: true, email: true } },
};

async function listForApplicant(applicantId, { skip, take }) {
  const [items, total] = await prisma.$transaction([
    prisma.application.findMany({
      where: { applicantId },
      include: applicationInclude,
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      skip,
      take,
    }),
    prisma.application.count({ where: { applicantId } }),
  ]);
  return { items, total };
}

async function listForOfficer(officerId, { skip, take }) {
  const [items, total] = await prisma.$transaction([
    prisma.application.findMany({
      where: { assignedOfficerId: officerId },
      include: applicationInclude,
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      skip,
      take,
    }),
    prisma.application.count({ where: { assignedOfficerId: officerId } }),
  ]);
  return { items, total };
}

async function listActiveForProcessor({ skip, take, search }) {
  const where = { status: "ACTIVE" };
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { id: { contains: q } },
      { applicant: { name: { contains: q } } },
      { applicant: { email: { contains: q } } },
    ];
  }

  const [items, total] = await prisma.$transaction([
    prisma.application.findMany({
      where,
      include: applicationInclude,
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      skip,
      take,
    }),
    prisma.application.count({ where }),
  ]);
  return { items, total };
}

async function findDetailById(id, { withOfficer = false } = {}) {
  return prisma.application.findUnique({
    where: { id },
    include: withOfficer ? officerInclude : applicationInclude,
  });
}

/** Latest document per checklist item in ONE query (no N+1). */
async function latestDocumentsByItem(checklistItemIds) {
  if (checklistItemIds.length === 0) return new Map();
  const docs = await prisma.document.findMany({
    where: { checklistItemId: { in: checklistItemIds } },
    orderBy: [{ uploadedAt: "desc" }, { id: "desc" }],
  });
  const map = new Map();
  for (const doc of docs) {
    if (!map.has(doc.checklistItemId)) map.set(doc.checklistItemId, doc);
  }
  return map;
}

/** All documents of an application, newest first (via its checklist items). */
async function listDocumentsByApplication(applicationId) {
  const items = await prisma.checklistItem.findMany({
    where: { applicationId },
    select: { id: true },
  });
  if (items.length === 0) return [];
  return prisma.document.findMany({
    where: { checklistItemId: { in: items.map((i) => i.id) } },
    orderBy: [{ uploadedAt: "desc" }, { id: "desc" }],
  });
}

async function listStageHistory(applicationId) {
  return prisma.stageHistory.findMany({
    where: { applicationId },
    include: { previousStage: true, newStage: true },
    orderBy: [{ changedAt: "desc" }, { newStage: { sequenceOrder: "desc" } }],
  });
}

/**
 * Picks the officer with the fewest assigned applications (ties: oldest
 * account). Working default for the assignment mechanism (flagged in the
 * Phase 3 report for owner confirmation).
 */
async function pickOfficer(client) {
  const officers = await client.user.findMany({
    where: { role: "OFFICER" },
    orderBy: [{ assignedApplications: { _count: "asc" } }, { email: "asc" }],
    take: 1,
  });
  return officers.length > 0 ? officers[0] : null;
}

module.exports = {
  applicationInclude,
  officerInclude,
  listForApplicant,
  listForOfficer,
  listActiveForProcessor,
  findDetailById,
  latestDocumentsByItem,
  listDocumentsByApplication,
  listStageHistory,
  pickOfficer,
};
