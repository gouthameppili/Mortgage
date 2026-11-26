"use strict";

const prisma = require("../lib/prisma");
const { ApiError } = require("../lib/errors");
const {
  applicationSummaryToApi,
  applicationDetailToApi,
  documentToApi,
  checklistItemToApi,
} = require("../lib/serializers");
const applicationRepository = require("../repositories/applicationRepository");

/**
 * Mortgage officer workflow. Officers may only access applications assigned to
 * them and may only resolve EXCEPTION checklist items (never override a clear
 * AI REJECTED result; never advance stages).
 */
const officerService = {
  async listAssignedApplications(user, { page, pageSize }) {
    const { items, total } = await applicationRepository.listForOfficer(user.id, {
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

  async getAssignedApplication(user, applicationId) {
    const app = await applicationRepository.findDetailById(applicationId, { withOfficer: true });
    if (!app) throw ApiError.notFound("Application not found");
    if (app.assignedOfficerId !== user.id) throw ApiError.forbidden();

    const [latestDocumentByItem, documents] = await Promise.all([
      applicationRepository.latestDocumentsByItem(app.checklistItems.map((i) => i.id)),
      applicationRepository.listDocumentsByApplication(applicationId),
    ]);

    return {
      ...applicationDetailToApi(app, app.applicant.name, latestDocumentByItem),
      documents: documents.map((doc) => documentToApi(doc, applicationId)),
    };
  },

  /**
   * Resolve an EXCEPTION checklist item (LLD 2 / contract).
   * - assigned officer only (403 otherwise)
   * - EXCEPTION items only (409 REVIEW_NOT_ALLOWED otherwise)
   * - a clear AI REJECTED result cannot be overridden: an override attempt on
   *   an item whose latest document is REJECTED is Forbidden (403, P8-D-01 /
   *   GTC-013) and the item state is unchanged
   * - documentId must be the item's LATEST document and that document must be
   *   the EXCEPTION one (409 STALE_DOCUMENT when a newer upload exists)
   * - mandatory reason; audit fields written atomically
   * - a decision never advances the application stage
   */
  async reviewException(user, applicationId, checklistItemId, dto) {
    const item = await prisma.checklistItem.findUnique({
      where: { id: checklistItemId },
      include: { application: { select: { id: true, assignedOfficerId: true } } },
    });
    if (!item || item.application.id !== applicationId) {
      throw ApiError.notFound("Checklist item not found");
    }
    if (item.application.assignedOfficerId !== user.id) {
      throw ApiError.forbidden();
    }

    const latestDoc = await prisma.document.findFirst({
      where: { checklistItemId: item.id },
      orderBy: [{ uploadedAt: "desc" }, { id: "desc" }],
    });

    // P8-D-01 / GTC-013: a REJECTED result (latest document) cannot be
    // overridden to SATISFIED — Forbidden, no state change, no AI rerun.
    // (ChecklistItem has no REJECTED status of its own: the rejected state is
    // carried by the item's latest document + the ACTION_REQUIRED mapping.)
    if (item.status === "REJECTED" || (latestDoc && latestDoc.validationStatus === "REJECTED")) {
      throw ApiError.forbidden(
        "A REJECTED checklist item cannot be overridden; the applicant must upload a corrected document"
      );
    }

    if (item.status !== "EXCEPTION") {
      throw new ApiError(409, "REVIEW_NOT_ALLOWED", "Only EXCEPTION checklist items can be reviewed");
    }

    if (!latestDoc || latestDoc.id !== dto.documentId) {
      throw new ApiError(
        409,
        "STALE_DOCUMENT",
        "The reviewed document is not the item's latest document; the applicant has re-uploaded"
      );
    }
    if (latestDoc.validationStatus !== "EXCEPTION") {
      throw new ApiError(
        409,
        "REVIEW_NOT_ALLOWED",
        "The item's latest document is not an EXCEPTION result"
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Atomic guard: item must still be EXCEPTION at write time.
      const result = await tx.checklistItem.updateMany({
        where: { id: item.id, status: "EXCEPTION" },
        data: {
          status: dto.decision,
          reviewedBy: user.id,
          reviewedDocumentId: dto.documentId,
          reviewedAt: new Date(),
          reviewReason: dto.reason,
          reviewDecision: dto.decision,
        },
      });
      if (result.count === 0) {
        throw new ApiError(409, "REVIEW_NOT_ALLOWED", "Checklist item is no longer in EXCEPTION");
      }

      await tx.application.update({
        where: { id: applicationId },
        data: { updatedAt: new Date() },
      });

      return tx.checklistItem.findUnique({ where: { id: item.id } });
    });

    const latestDocumentByItem = await applicationRepository.latestDocumentsByItem([item.id]);
    return checklistItemToApi(updated, latestDocumentByItem);
  },
};

module.exports = officerService;
