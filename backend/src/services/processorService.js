"use strict";

const prisma = require("../lib/prisma");
const { ApiError } = require("../lib/errors");
const {
  applicationSummaryToApi,
  applicationDetailToApi,
  applicationToApi,
  stageHistoryToApi,
  notificationToApi,
} = require("../lib/serializers");
const applicationRepository = require("../repositories/applicationRepository");
const stageRepository = require("../repositories/stageRepository");
const notificationRepository = require("../repositories/notificationRepository");

/**
 * Processing team workflow (LLD 3 / contract).
 * PROCESSOR role only. Transitions are validated against the current stage and
 * their preconditions, executed atomically with a StageHistory record and an
 * unread applicant notification. Refused transitions change nothing.
 * READY_FOR_BANK_ASSESSMENT means ready for the bank's own assessment — never
 * an approval.
 */
const TRANSITION_RULES = {
  DOCUMENT_VERIFICATION: { from: "DOCUMENT_COLLECTION", requiresAllSatisfied: true },
  VALUATION_BOOKED: { from: "DOCUMENT_VERIFICATION" },
  READY_FOR_BANK_ASSESSMENT: { from: "VALUATION_BOOKED" },
};

const processorService = {
  async listActiveApplications(user, { page, pageSize, search }) {
    const { items, total } = await applicationRepository.listActiveForProcessor({
      skip: (page - 1) * pageSize,
      take: pageSize,
      search,
    });
    return {
      items: items.map((app) => applicationSummaryToApi(app, app.applicant.name)),
      page,
      pageSize,
      total,
    };
  },

  async getApplicationDetail(user, applicationId) {
    const app = await applicationRepository.findDetailById(applicationId);
    if (!app) throw ApiError.notFound("Application not found");
    const latestDocumentByItem = await applicationRepository.latestDocumentsByItem(
      app.checklistItems.map((i) => i.id)
    );
    return applicationDetailToApi(app, app.applicant.name, latestDocumentByItem);
  },

  async transition(user, applicationId, dto) {
    const rule = TRANSITION_RULES[dto.targetStage];
    const fromStage = await stageRepository.findByName(prisma, rule.from);
    const toStage = await stageRepository.findByName(prisma, dto.targetStage);

    const result = await prisma.$transaction(async (tx) => {
      const app = await tx.application.findUnique({
        where: { id: applicationId },
        include: { checklistItems: true, currentStage: true },
      });
      if (!app) throw ApiError.notFound("Application not found");

      if (app.status !== "ACTIVE" || app.currentStageId !== fromStage.id) {
        throw new ApiError(
          409,
          "STAGE_TRANSITION_NOT_ALLOWED",
          `Transition to ${dto.targetStage} is not allowed from the application's current state`
        );
      }

      if (rule.requiresAllSatisfied) {
        const outstanding = app.checklistItems.filter(
          (item) => item.isMandatory && item.status !== "SATISFIED"
        );
        if (outstanding.length > 0) {
          throw new ApiError(
            409,
            "MANDATORY_ITEMS_OUTSTANDING",
            "All mandatory checklist items must be SATISFIED before entering Document Verification"
          );
        }
      }

      // Atomic guard: only one transition per stage state (concurrency-safe).
      const updated = await tx.application.updateMany({
        where: { id: app.id, status: "ACTIVE", currentStageId: fromStage.id },
        data: {
          currentStageId: toStage.id,
          ...(dto.valuationDate ? { valuationDate: dto.valuationDate } : {}),
          updatedAt: new Date(),
        },
      });
      if (updated.count === 0) {
        throw new ApiError(409, "STAGE_TRANSITION_NOT_ALLOWED", "Application state changed concurrently");
      }

      const stageHistory = await tx.stageHistory.create({
        data: {
          applicationId: app.id,
          previousStageId: fromStage.id,
          newStageId: toStage.id,
          changedBy: user.id,
        },
        include: { previousStage: true, newStage: true },
      });
      const notification = await notificationRepository.createStageChanged(
        tx,
        app.id,
        app.applicantId,
        dto.targetStage
      );

      return { stageHistory, notification, applicationId: app.id };
    });

    // Re-read the updated application for the response payload.
    const app = await applicationRepository.findDetailById(result.applicationId);
    return {
      application: applicationToApi(app),
      stageHistory: stageHistoryToApi(result.stageHistory),
      notification: notificationToApi(result.notification),
    };
  },
};

module.exports = processorService;
