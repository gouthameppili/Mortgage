"use strict";

/**
 * Entity → API response mappers matching the approved OpenAPI schemas.
 * BigInt paise values are converted to JSON-safe Numbers (values used for
 * property/loan amounts are far below Number.MAX_SAFE_INTEGER).
 */

function isoOrNull(value) {
  return value ? new Date(value).toISOString() : null;
}

function bigIntToNumber(value) {
  return typeof value === "bigint" ? Number(value) : value;
}

/** Application schema (no summary fields). */
function applicationToApi(application) {
  return {
    id: application.id,
    applicantId: application.applicantId,
    propertyAddress: application.propertyAddress,
    propertyType: application.propertyType,
    estimatedPropertyValuePaise: bigIntToNumber(application.estimatedPropertyValue),
    requestedLoanAmountPaise: bigIntToNumber(application.requestedLoanAmount),
    status: application.status,
    currentStage: application.currentStage ? application.currentStage.name : null,
    valuationDate: isoOrNull(application.valuationDate),
    createdAt: isoOrNull(application.createdAt),
    updatedAt: isoOrNull(application.updatedAt),
  };
}

/**
 * ChecklistItem schema. `latestDocumentByItem` maps checklistItemId -> the
 * item's latest Document row (drives latestDocumentId/latestValidationResult/reason).
 */
function checklistItemToApi(item, latestDocumentByItem) {
  const latest = latestDocumentByItem ? latestDocumentByItem.get(item.id) : undefined;
  return {
    id: item.id,
    applicationId: item.applicationId,
    type: item.requiredDocumentType,
    description: item.description,
    isMandatory: item.isMandatory,
    status: item.status,
    latestDocumentId: latest ? latest.id : null,
    latestValidationResult: latest ? latest.validationStatus : null,
    reason: latest ? latest.validationReason : null,
    reviewedBy: item.reviewedBy,
    reviewedDocumentId: item.reviewedDocumentId,
    reviewedAt: isoOrNull(item.reviewedAt),
    reviewReason: item.reviewReason,
    reviewDecision: item.reviewDecision,
    createdAt: isoOrNull(item.createdAt),
    updatedAt: isoOrNull(item.updatedAt),
  };
}

/**
 * ApplicationSummary fields (applicantName, applicantEmail, outstandingMandatoryCount,
 * needsAttention) per the contract definitions.
 */
function applicationSummaryFields(application, checklistItems, applicantName) {
  const mandatory = (checklistItems || []).filter((item) => item.isMandatory);
  return {
    applicantName,
    applicantEmail: application.applicant ? application.applicant.email : null,
    outstandingMandatoryCount: mandatory.filter((item) => item.status !== "SATISFIED").length,
    needsAttention:
      application.status === "ON_HOLD" ||
      mandatory.some((item) => item.status === "ACTION_REQUIRED" || item.status === "EXCEPTION"),
  };
}

/** ApplicationSummary = Application + summary fields. */
function applicationSummaryToApi(application, applicantName) {
  return {
    ...applicationToApi(application),
    ...applicationSummaryFields(application, application.checklistItems, applicantName),
  };
}

/** ApplicationDetail = ApplicationSummary + checklist[]. */
function applicationDetailToApi(application, applicantName, latestDocumentByItem) {
  return {
    ...applicationSummaryToApi(application, applicantName),
    checklist: (application.checklistItems || []).map((item) =>
      checklistItemToApi(item, latestDocumentByItem)
    ),
  };
}

function documentToApi(document, applicationId) {
  return {
    id: document.id,
    applicationId: applicationId,
    checklistItemId: document.checklistItemId,
    fileName: document.originalFilename,
    mimeType: document.mimeType,
    sizeBytes: document.fileSize,
    uploadedAt: isoOrNull(document.uploadedAt),
    validationResult: document.validationStatus,
    detectedDocumentType: document.detectedDocumentType,
    reason: document.validationReason,
  };
}

function stageHistoryToApi(history) {
  return {
    id: history.id,
    applicationId: history.applicationId,
    previousStage: history.previousStage ? history.previousStage.name : null,
    newStage: history.newStage.name,
    changedAt: isoOrNull(history.changedAt),
    changedBy: history.changedBy,
    reason: history.reason ?? null,
  };
}

function notificationToApi(notification) {
  return {
    id: notification.id,
    applicationId: notification.applicationId,
    recipientUserId: notification.recipientUserId,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    isRead: notification.isRead,
    createdAt: isoOrNull(notification.createdAt),
  };
}

/** ConversationMessage schema (approved Copilot contract). senderId is null
 * for COPILOT messages. */
function messageToApi(message) {
  return {
    id: message.id,
    applicationId: message.applicationId,
    senderType: message.senderType,
    senderId: message.senderId ?? null,
    content: message.content,
    createdAt: isoOrNull(message.createdAt),
  };
}

module.exports = {
  isoOrNull,
  bigIntToNumber,
  applicationToApi,
  applicationSummaryToApi,
  applicationDetailToApi,
  applicationSummaryFields,
  checklistItemToApi,
  documentToApi,
  stageHistoryToApi,
  notificationToApi,
  messageToApi,
};
