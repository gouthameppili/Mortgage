"use strict";

const prisma = require("../lib/prisma");
const { ApiError } = require("../lib/errors");
const { CHECKLIST_DEFINITIONS } = require("../lib/checklistDefinitions");
const {
  applicationSummaryToApi,
  applicationDetailToApi,
  stageHistoryToApi,
} = require("../lib/serializers");
const applicationRepository = require("../repositories/applicationRepository");
const stageRepository = require("../repositories/stageRepository");

/**
 * Applicant-facing application workflow. Ownership is enforced here (server
 * side) on top of route-level role checks: applicants may only touch their own
 * applications (IDOR protection).
 */
const applicationService = {
  async createApplication(user, dto) {
    const application = await prisma.application.create({
      data: {
        applicantId: user.id,
        propertyAddress: dto.propertyAddress,
        propertyType: dto.propertyType,
        estimatedPropertyValue: BigInt(dto.estimatedPropertyValuePaise),
        requestedLoanAmount: BigInt(dto.requestedLoanAmountPaise),
        status: "DRAFT",
      },
    });
    return application;
  },

  async listOwnApplications(user, { page, pageSize }) {
    const { items, total } = await applicationRepository.listForApplicant(user.id, {
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return {
      items: items.map((app) => applicationSummaryToApi(app, app.applicant.name)),
      page,
      pageSize,
      total,
    };
  },

  async getOwnApplication(user, applicationId) {
    const app = await applicationRepository.findDetailById(applicationId);
    if (!app) throw ApiError.notFound("Application not found");
    if (app.applicantId !== user.id) throw ApiError.forbidden();
    const latestDocumentByItem = await applicationRepository.latestDocumentsByItem(
      app.checklistItems.map((i) => i.id)
    );
    return applicationDetailToApi(app, app.applicant.name, latestDocumentByItem);
  },

  /**
   * Submission (contract: one atomic transaction):
   *  (1) DRAFT -> ACTIVE; (2) StageHistory null -> APPLICATION_SUBMITTED;
   *  (3) StageHistory APPLICATION_SUBMITTED -> DOCUMENT_COLLECTION;
   *  (4) currentStage = DOCUMENT_COLLECTION; (5) create the five mandatory
   *  PENDING checklist items. changedBy is the submitting applicant.
   *
   * Assignment (owner-approved P3-D-01): the application is assigned to the
   * least-loaded eligible OFFICER. The data model has no active/eligibility
   * flag, so eligibility is role === "OFFICER". If no officer exists the
   * submission fails safely: the transaction rolls back and the application
   * stays a retryable DRAFT (no partial submission).
   *
   * Concurrency: a repeat submission of the same application loses the atomic
   * updateMany({where: {id, status: "DRAFT"}}) guard and rolls back with 409.
   * Two simultaneous submissions of DIFFERENT applications each commit fully;
   * under exact simultaneity both may observe the same least-loaded officer
   * (assignment fairness degrades, transactional consistency never does).
   */
  async submit(user, applicationId) {
    await prisma.$transaction(async (tx) => {
      const app = await tx.application.findUnique({ where: { id: applicationId } });
      if (!app) throw ApiError.notFound("Application not found");
      if (app.applicantId !== user.id) throw ApiError.forbidden();
      if (app.status !== "DRAFT") {
        throw ApiError.conflict("Application has already been submitted");
      }

      const submittedStage = await stageRepository.findByName(tx, "APPLICATION_SUBMITTED");
      const collectionStage = await stageRepository.findByName(tx, "DOCUMENT_COLLECTION");

      const officer = await applicationRepository.pickOfficer(tx);
      if (!officer) {
        // Safe failure (P3-D-01): no eligible officer -> full rollback, the
        // application remains a DRAFT the applicant can resubmit later.
        throw ApiError.conflict("No officer is available to review applications");
      }

      // Atomic guard: only the first submission of a DRAFT application proceeds.
      const updated = await tx.application.updateMany({
        where: { id: app.id, status: "DRAFT" },
        data: {
          status: "ACTIVE",
          currentStageId: collectionStage.id,
          assignedOfficerId: officer.id,
          updatedAt: new Date(),
        },
      });
      if (updated.count === 0) {
        throw ApiError.conflict("Application has already been submitted");
      }

      await tx.stageHistory.create({
        data: { applicationId: app.id, previousStageId: null, newStageId: submittedStage.id, changedBy: user.id },
      });
      await tx.stageHistory.create({
        data: {
          applicationId: app.id,
          previousStageId: submittedStage.id,
          newStageId: collectionStage.id,
          changedBy: user.id,
        },
      });

      await tx.checklistItem.createMany({
        data: CHECKLIST_DEFINITIONS.map((def) => ({
          applicationId: app.id,
          requiredDocumentType: def.type,
          description: def.description,
          isMandatory: true,
          status: "PENDING",
        })),
      });
    });

    return this.getOwnApplication(user, applicationId);
  },

  /**
   * Stage history access: owning applicant, assigned officer, or any processor.
   */
  async getStageHistory(user, applicationId) {
    const app = await applicationRepository.findDetailById(applicationId);
    if (!app) throw ApiError.notFound("Application not found");

    const allowed =
      (user.role === "APPLICANT" && app.applicantId === user.id) ||
      (user.role === "OFFICER" && app.assignedOfficerId === user.id) ||
      user.role === "PROCESSOR";
    if (!allowed) throw ApiError.forbidden();

    const histories = await applicationRepository.listStageHistory(applicationId);
    return { items: histories.map(stageHistoryToApi) };
  },
};

module.exports = applicationService;
