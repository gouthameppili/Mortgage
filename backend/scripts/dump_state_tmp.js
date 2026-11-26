"use strict";
/* One-off inspection dump for the Phase 5 acceptance pass (read-only). */
const prisma = require("../src/lib/prisma");

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true },
  });
  console.log(JSON.stringify({ users }, null, 1));
  const apps = await prisma.application.findMany({
    include: {
      applicant: { select: { email: true, name: true } },
      currentStage: { select: { name: true } },
      checklistItems: {
        select: {
          id: true, requiredDocumentType: true, status: true, isMandatory: true,
          reviewDecision: true, reviewReason: true,
          documents: { select: { validationStatus: true, validationReason: true, uploadedAt: true }, orderBy: { uploadedAt: "desc" }, take: 1 },
        },
      },
      stageHistory: { select: { previousStageId: true, newStageId: true, changedAt: true, newStage: { select: { name: true } } } },
    },
  });
  const slim = apps.map((a) => ({
    id: a.id, status: a.status, stage: a.currentStage ? a.currentStage.name : null,
    applicant: a.applicant.email,
    checklist: a.checklistItems.map((i) => ({
      type: i.requiredDocumentType, status: i.status, mandatory: i.isMandatory,
      review: i.reviewDecision, reviewReason: i.reviewReason,
      latestValidation: i.documents[0] ? { v: i.documents[0].validationStatus, r: i.documents[0].validationReason } : null,
    })),
    history: a.stageHistory.map((h) => ({ to: h.newStage.name, at: h.changedAt })),
  }));
  console.log(JSON.stringify({ applications: slim }, null, 1));
  const messages = await prisma.message.findMany({ select: { applicationId: true, senderType: true, content: true } });
  console.log(JSON.stringify({ messageCount: messages.length }, null, 1));
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
