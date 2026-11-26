"use strict";
/* Phase 5 acceptance scenario seed (temporary, demonstration-only).
 * Builds the acceptance scenario DIRECTLY in the runtime database so the
 * live copilot acceptance does not depend on the (already separately proven)
 * Phase 4 upload pipeline: uploads were demonstrated live earlier in this
 * session (REJECTED + ACCEPTED paths); this seed only recreates equivalent
 * checklist state quickly and deterministically.
 * Idempotent per run email prefix; printed credentials are synthetic.
 */
const prisma = require("../src/lib/prisma");
const { hashPassword } = require("../src/lib/passwords");
const { CHECKLIST_DEFINITIONS } = require("../src/lib/checklistDefinitions");

const STAMP = process.argv[2] || String(Date.now());
const EMAIL = `e2e-p5-acc-${STAMP}@test.example`;
const OTHER_EMAIL = `e2e-p5-other-${STAMP}@test.example`;
const PASSWORD = "Str0ngPass!1";

async function main() {
  const stages = await prisma.stage.findMany();
  const stageByName = Object.fromEntries(stages.map((s) => [s.name, s.id]));

  const passwordHash = await hashPassword(PASSWORD);
  const holder = await prisma.user.create({
    data: {
      name: "Arjun Mehta",
      email: EMAIL,
      passwordHash,
      role: "APPLICANT",
      applicant: { create: {} },
    },
  });
  const other = await prisma.user.create({
    data: {
      name: "Second Applicant",
      email: OTHER_EMAIL,
      passwordHash,
      role: "APPLICANT",
      applicant: { create: {} },
    },
  });

  const application = await prisma.application.create({
    data: {
      applicantId: holder.id,
      currentStageId: stageByName.DOCUMENT_COLLECTION,
      status: "ACTIVE",
      propertyAddress: "7 Copilot Lane, Bengaluru 560001",
      propertyType: "APARTMENT",
      estimatedPropertyValue: 850000000n,
      requestedLoanAmount: 510000000n,
    },
  });
  const otherApplication = await prisma.application.create({
    data: {
      applicantId: other.id,
      currentStageId: stageByName.DOCUMENT_COLLECTION,
      status: "ACTIVE",
      propertyAddress: "9 Other Street, Mumbai 400001",
      propertyType: "APARTMENT",
      estimatedPropertyValue: 700000000n,
      requestedLoanAmount: 420000000n,
    },
  });

  // Two approved submission events (BR-02): submitted -> document collection.
  await prisma.stageHistory.createMany({
    data: [
      {
        applicationId: application.id,
        previousStageId: null,
        newStageId: stageByName.APPLICATION_SUBMITTED,
        changedBy: holder.id,
        reason: "Application submitted",
      },
      {
        applicationId: application.id,
        previousStageId: stageByName.APPLICATION_SUBMITTED,
        newStageId: stageByName.DOCUMENT_COLLECTION,
        changedBy: holder.id,
        reason: "Checklist generated",
      },
    ],
  });

  const byType = Object.fromEntries(CHECKLIST_DEFINITIONS.map((d) => [d.type, d]));
  const itemState = {
    PAYSLIP: { status: "SATISFIED", doc: ["ACCEPTED", "The uploaded payslip was recognised and the required information is present and consistent.", "PAYSLIP"] },
    BANK_STATEMENT: { status: "ACTION_REQUIRED", doc: ["REJECTED", "The name on the document clearly differs from the application holder.", "BANK_STATEMENT"] },
    IDENTITY_PROOF: { status: "EXCEPTION", doc: ["EXCEPTION", "The document type could not be determined confidently; officer review is required.", "IDENTITY_PROOF"] },
    ADDRESS_PROOF: { status: "PENDING", doc: null },
    PURCHASE_AGREEMENT: { status: "PENDING", doc: null },
  };

  const itemIds = {};
  for (const def of CHECKLIST_DEFINITIONS) {
    const state = itemState[def.type];
    const item = await prisma.checklistItem.create({
      data: {
        applicationId: application.id,
        requiredDocumentType: def.type,
        description: def.description,
        isMandatory: true,
        status: state.status,
      },
    });
    itemIds[def.type] = item.id;
    if (state.doc) {
      await prisma.document.create({
        data: {
          checklistItemId: item.id,
          storageKey: `acceptance/${STAMP}/${def.type.toLowerCase()}.pdf`,
          originalFilename: `${def.type.toLowerCase()}.pdf`,
          mimeType: "application/pdf",
          fileSize: 5000,
          validationStatus: state.doc[0],
          validationReason: state.doc[1],
          detectedDocumentType: state.doc[2],
        },
      });
    }
  }

  // Second applicant's checklist (IDOR target has its own conversation scope).
  for (const def of CHECKLIST_DEFINITIONS) {
    await prisma.checklistItem.create({
      data: {
        applicationId: otherApplication.id,
        requiredDocumentType: def.type,
        description: def.description,
        isMandatory: true,
        status: "PENDING",
      },
    });
  }

  console.log(JSON.stringify({
    stamp: STAMP,
    holderEmail: EMAIL,
    holderPassword: PASSWORD,
    otherEmail: OTHER_EMAIL,
    applicationId: application.id,
    otherApplicationId: otherApplication.id,
    itemIds,
  }, null, 1));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
