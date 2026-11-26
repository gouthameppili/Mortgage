"use strict";

/**
 * Document ingestion workflow (Phase 4).
 *
 * Backend authority (approved): the Node backend owns identity matching, the
 * D-11 validation rules, the final ACCEPTED/REJECTED/EXCEPTION outcome and all
 * database writes. The AI service only extracts/classifies and never decides.
 *
 * Safeguards implemented here:
 * - Every successfully stored PDF creates a Document row (even when AI
 *   validation later fails); invalid uploads are rejected with 4xx and create
 *   no Document row.
 * - SATISFIED checklist items are locked (409 CHECKLIST_ITEM_LOCKED).
 * - Stale-result guard: a validation result may only drive the checklist item
 *   status while it belongs to the item's LATEST document, and only while the
 *   item is still receptive (PENDING / ACTION_REQUIRED / EXCEPTION). An older
 *   in-flight attempt never overwrites the current state.
 * - AI failure or timeout stores the attempt with EXCEPTION and an
 *   explanatory reason; the item is never marked SATISFIED by a failure path.
 */

const crypto = require("node:crypto");
const prisma = require("../lib/prisma");
const { ApiError } = require("../lib/errors");
const { isOversize, hasPdfSignature } = require("../lib/pdfGuard");
const storage = require("../lib/storage");
const { documentToApi, checklistItemToApi } = require("../lib/serializers");
const applicationRepository = require("../repositories/applicationRepository");
const validationRules = require("../lib/validationRules");
const aiClient = require("./aiClient");

/** ChecklistItem status per validation outcome (approved outcome mapping). */
const ITEM_STATUS_BY_OUTCOME = {
  ACCEPTED: "SATISFIED",
  REJECTED: "ACTION_REQUIRED",
  EXCEPTION: "EXCEPTION",
};

/** Item statuses that may still receive a new validation-driven status. */
const RECEPTIVE_ITEM_STATUSES = ["PENDING", "ACTION_REQUIRED", "EXCEPTION"];

/** Response copy per outcome (working default copy, flagged for owner review). */
const OUTCOME_MESSAGES = {
  ACCEPTED: "Document accepted; the checklist item is satisfied.",
  REJECTED: "Document was rejected; review the reason and re-upload if applicable.",
  EXCEPTION: "Document stored for officer review.",
};

const AI_UNAVAILABLE_REASON =
  "AI validation could not be completed (service unavailable or timed out); the document requires officer review.";

const documentService = {
  /**
   * POST /api/applications/:applicationId/checklist-items/:checklistItemId/documents
   * Stores the PDF, persists the attempt, validates via the AI service and
   * returns the final outcome in the same response (contract).
   */
  async uploadChecklistDocument(user, applicationId, checklistItemId, file) {
    // 1. Contract file checks happen BEFORE any persistence: rejected files
    //    (bad signature / oversize) never create a Document row.
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw ApiError.validation("A PDF file is required");
    }
    if (isOversize(file.size)) {
      throw new ApiError(413, "FILE_TOO_LARGE", "File exceeds the 10 MB limit");
    }
    if (!hasPdfSignature(file.buffer)) {
      throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Only valid PDF files are accepted");
    }

    // 2. Ownership + checklist membership (IDOR-safe, no cross-application access).
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        applicant: { select: { name: true } },
        checklistItems: { where: { id: checklistItemId } },
      },
    });
    if (!application) throw ApiError.notFound("Application not found");
    if (application.applicantId !== user.id) throw ApiError.forbidden();
    const item = application.checklistItems[0];
    if (!item) throw ApiError.notFound("Checklist item not found");
    if (item.status === "SATISFIED") {
      throw new ApiError(
        409,
        "CHECKLIST_ITEM_LOCKED",
        "A SATISFIED checklist item is locked and cannot receive new documents"
      );
    }

    // 3. Store the file and persist the attempt BEFORE validation so that
    //    every stored upload is preserved, whatever happens later.
    const documentId = crypto.randomUUID();
    const storageKey = storage.buildStorageKey(applicationId, checklistItemId, documentId);
    await storage.writeStoredFile(storageKey, file.buffer);
    const document = await prisma.document.create({
      data: {
        id: documentId,
        checklistItemId,
        storageKey,
        originalFilename: file.originalname,
        mimeType: "application/pdf",
        fileSize: file.size,
      },
    });

    // 4. Validate and persist the outcome (backend owns the final decision).
    const { document: finalDoc, itemRow } = await this.validateStoredDocument(
      document,
      item,
      application
    );
    return {
      document: documentToApi(finalDoc, applicationId),
      checklistItem: checklistItemToApi(itemRow, new Map([[item.id, finalDoc]])),
      message: OUTCOME_MESSAGES[finalDoc.validationStatus],
    };
  },

  /**
   * Runs the AI validation for a stored document and persists the outcome.
   * The AI service returns observations/evidence only; the final
   * ACCEPTED/REJECTED/EXCEPTION decision is derived HERE, deterministically.
   */
  async validateStoredDocument(document, item, application) {
    try {
      const observation = await aiClient.validateDocument({
        // The internal contract sends the POSIX storage key relative to the
        // shared uploads root; the AI service resolves it against its own
        // configured root. No absolute filesystem paths cross the boundary.
        storagePath: document.storageKey,
        checklistType: item.requiredDocumentType,
      });
      const outcome = this.decideOutcome(observation, item.requiredDocumentType, application.applicant.name);
      return this.persistOutcome(document, item, outcome, application);
    } catch (err) {
      if (err instanceof aiClient.AiServiceError) {
        return this.persistOutcome(document, item, {
          validationStatus: "EXCEPTION",
          validationReason: AI_UNAVAILABLE_REASON,
        }, application);
      }
      throw err;
    }
  },

  /**
   * Deterministic decision assembly (backend authority):
   * - technical failures (extraction/masking/LLM) -> EXCEPTION, never SATISFIED;
   * - unconfident classification -> EXCEPTION;
   * - confident wrong type -> REJECTED (expected-document reason, C-16);
   * - identity mismatch -> REJECTED, ambiguous identity -> EXCEPTION;
   * - missing required fields / rule violations -> REJECTED;
   * - everything passes -> ACCEPTED.
   */
  decideOutcome(observation, requiredType, applicantName) {
    const extraction = observation && observation.extraction;
    if (!extraction || extraction.status !== "OK") {
      return {
        validationStatus: "EXCEPTION",
        validationReason: `The document could not be processed (${(extraction && extraction.status) || "no extraction result"}); officer review is required.`,
      };
    }
    const masking = observation.masking;
    if (!masking || masking.status !== "OK") {
      return {
        validationStatus: "EXCEPTION",
        validationReason: "Document content could not be safely prepared for analysis; officer review is required.",
      };
    }
    const llm = observation.llm;
    if (!llm) {
      return {
        validationStatus: "EXCEPTION",
        validationReason: "The AI analysis did not return a result; officer review is required.",
      };
    }
    if (llm.status === "LLM_TIMEOUT") {
      return {
        validationStatus: "EXCEPTION",
        validationReason: "AI analysis timed out before completing; the document requires officer review.",
      };
    }
    if (llm.status !== "OK") {
      return {
        validationStatus: "EXCEPTION",
        validationReason: `The AI analysis could not be completed (${llm.message || "unknown technical issue"}); officer review is required.`,
      };
    }
    if (!llm.classification_confident || !llm.detected_document_type) {
      return {
        validationStatus: "EXCEPTION",
        validationReason: "The document type could not be determined confidently; officer review is required.",
        detectedDocumentType: llm.detected_document_type || null,
      };
    }

    const detectedType = llm.detected_document_type;
    if (detectedType !== requiredType) {
      return {
        validationStatus: "REJECTED",
        validationReason: `This document was classified as a ${validationRules.TYPE_LABELS[detectedType]}, but the checklist requires a ${validationRules.TYPE_LABELS[requiredType]}. Please upload the correct document type.`,
        detectedDocumentType: detectedType,
      };
    }

    if (validationRules.IDENTITY_CHECK_TYPES.has(requiredType)) {
      const identity = validationRules.matchIdentity(applicantName, extraction.text);
      // Clear mismatch is a deterministic failure (C-16): REJECTED regardless
      // of anything else.
      if (identity.outcome === "MISMATCH") {
        return {
          validationStatus: "REJECTED",
          validationReason: `${identity.reason}.`,
          detectedDocumentType: detectedType,
        };
      }

      // Missing mandatory fields are deterministic failures (approved decision
      // #2: REJECTED, never EXCEPTION) and take precedence over an ambiguous
      // identity result.
      const ruleOutcome =
        requiredType === "PAYSLIP"
          ? validationRules.applyPayslipRules(llm.fields)
          : validationRules.applyBankStatementRules(llm.fields, identity);
      if (ruleOutcome.outcome === "ACCEPTED" && identity.outcome === "AMBIGUOUS") {
        return {
          validationStatus: "EXCEPTION",
          validationReason: `${identity.reason}; officer review is required.`,
          detectedDocumentType: detectedType,
        };
      }
      return {
        validationStatus: ruleOutcome.outcome,
        validationReason: ruleOutcome.reason,
        detectedDocumentType: detectedType,
      };
    }

    // Presence-check types (approved decision #5).
    const presenceOutcome = validationRules.applyPresenceRules(requiredType);
    return {
      validationStatus: presenceOutcome.outcome,
      validationReason: presenceOutcome.reason,
      detectedDocumentType: detectedType,
    };
  },

  /**
   * GET /api/applications/:applicationId/documents
   * The owning applicant only (contract: listApplicantDocuments); officers and
   * processors receive documents through their own detail endpoints.
   */
  async listApplicationDocuments(user, applicationId) {
    const application = await prisma.application.findUnique({ where: { id: applicationId } });
    if (!application) throw ApiError.notFound("Application not found");
    if (application.applicantId !== user.id) throw ApiError.forbidden();

    const documents = await applicationRepository.listDocumentsByApplication(applicationId);
    return { items: documents.map((doc) => documentToApi(doc, applicationId)) };
  },

  /**
   * GET /api/documents/:documentId/file
   * Contract: "Applicant owner or officer assigned to the parent application
   * only; authorization is checked through the parent application." Processors
   * are excluded by the approved contract.
   */
  async getDocumentFile(user, documentId) {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        checklistItem: {
          include: { application: { select: { id: true, applicantId: true, assignedOfficerId: true } } },
        },
      },
    });
    if (!document) throw ApiError.notFound("Document not found");

    const application = document.checklistItem.application;
    const allowed =
      (user.role === "APPLICANT" && application.applicantId === user.id) ||
      (user.role === "OFFICER" && application.assignedOfficerId === user.id);
    if (!allowed) throw ApiError.forbidden();

    if (!(await storage.storedFileExists(document.storageKey))) {
      throw ApiError.notFound("Document file not found");
    }
    return document;
  },

  /**
   * Persists a validation outcome atomically:
   * - the document row always receives its own result;
   * - the checklist item status only changes when this document is still the
   *   item's LATEST upload and the item is still receptive (stale-result guard).
   * - the parent application updatedAt is bumped to ensure queue re-entry moves
   *   the application to the top of processing/officer dashboards immediately.
   */
  async persistOutcome(document, item, outcome, application) {
    return prisma.$transaction(async (tx) => {
      const updatedDoc = await tx.document.update({
        where: { id: document.id },
        data: {
          validationStatus: outcome.validationStatus,
          detectedDocumentType: outcome.detectedDocumentType ?? null,
          confidenceScore: outcome.confidenceScore ?? null,
          validationReason: outcome.validationReason,
        },
      });

      const appId = item.applicationId || (application && application.id);
      if (appId) {
        await tx.application.update({
          where: { id: appId },
          data: { updatedAt: new Date() },
        });
      }

      const latest = await tx.document.findFirst({
        where: { checklistItemId: item.id },
        orderBy: [{ uploadedAt: "desc" }, { id: "desc" }],
      });
      if (!latest || latest.id !== document.id) {
        const itemRow = await tx.checklistItem.findUnique({ where: { id: item.id } });
        return { document: updatedDoc, itemRow };
      }

      await tx.checklistItem.updateMany({
        where: { id: item.id, status: { in: RECEPTIVE_ITEM_STATUSES } },
        data: { status: ITEM_STATUS_BY_OUTCOME[outcome.validationStatus] },
      });
      const itemRow = await tx.checklistItem.findUnique({ where: { id: item.id } });
      return { document: updatedDoc, itemRow };
    });
  },
};

module.exports = documentService;
