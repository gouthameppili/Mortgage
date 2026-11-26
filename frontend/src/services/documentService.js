import { getDb, nextId } from "../mock/db";
import { getMockCurrentUserSync } from "./authService";
import { getOwnedApplicationForRole } from "./access";
import { ApiError, clone, mockRequest, nowIso } from "../mock/simulatedApi";
import { MAX_UPLOAD_BYTES } from "../constants/statuses";
import { simulateValidationOutcome } from "../mock/validationSimulation";
import { apiRequest, isLiveBackend } from "./apiClient";

const UPLOAD_MESSAGES = {
  ACCEPTED: "Document accepted; the checklist item is satisfied.",
  REJECTED: "Document rejected; the checklist item requires action.",
  EXCEPTION: "The document could not be validated automatically; it has been routed for manual review.",
};

function requireApplicant() {
  const user = getMockCurrentUserSync();
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "No active session.");
  if (user.role !== "APPLICANT") {
    throw new ApiError(403, "FORBIDDEN", "Only applicants can upload documents.");
  }
  return user;
}

export const documentService = {
  async uploadDocument(applicationId, checklistItemId, fileMeta) {
    if (isLiveBackend()) {
      const raw = fileMeta?.rawFile || fileMeta?.file || fileMeta;
      const formData = new FormData();
      formData.append("file", raw);

      const result = await apiRequest(
        `/applications/${encodeURIComponent(applicationId)}/checklist-items/${encodeURIComponent(checklistItemId)}/documents`,
        {
          method: "POST",
          body: formData,
          timeoutMs: 300000,
        }
      );

      const validationResult = result?.document?.validationResult;
      return {
        document: result.document,
        checklistItem: result.checklistItem,
        message: UPLOAD_MESSAGES[validationResult] || "Document uploaded and processed successfully.",
      };
    }

    return mockRequest(() => {
      const user = requireApplicant();
      const application = getOwnedApplicationForRole(applicationId, user, "APPLICANT");
      const db = getDb();
      const checklistItem = db.checklistItems.find(
        (entry) => entry.id === checklistItemId && entry.applicationId === application.id
      );
      if (!checklistItem) {
        throw new ApiError(404, "NOT_FOUND", "Checklist item not found.");
      }
      if (checklistItem.status === "SATISFIED") {
        throw new ApiError(
          409,
          "CHECKLIST_ITEM_LOCKED",
          "This checklist item was accepted and is locked; it cannot be re-uploaded."
        );
      }
      const name = String(fileMeta?.fileName ?? "");
      const type = String(fileMeta?.mimeType ?? "");
      if (!name.toLowerCase().endsWith(".pdf") || type !== "application/pdf") {
        throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Only PDF files are accepted.");
      }
      const sizeBytes = Number(fileMeta?.sizeBytes ?? 0);
      if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
        throw new ApiError(400, "VALIDATION_ERROR", "Request validation failed.", [
          { field: "file", message: "The selected file could not be read." },
        ]);
      }
      if (sizeBytes > MAX_UPLOAD_BYTES) {
        throw new ApiError(413, "FILE_TOO_LARGE", "The file exceeds the 10 MB limit.");
      }

      const outcome = simulateValidationOutcome(checklistItem.type, name);
      const timestamp = nowIso();
      const document = {
        id: nextId("DOC"),
        applicationId: application.id,
        checklistItemId: checklistItem.id,
        fileName: name,
        mimeType: "application/pdf",
        sizeBytes,
        uploadedAt: timestamp,
        validationResult: outcome.validationResult,
        detectedDocumentType: outcome.detectedDocumentType,
        reason: outcome.reason,
      };
      db.documents.push(document);
      checklistItem.latestDocumentId = document.id;
      checklistItem.latestValidationResult = outcome.validationResult;
      checklistItem.reason = outcome.reason;
      checklistItem.status =
        outcome.validationResult === "ACCEPTED"
          ? "SATISFIED"
          : outcome.validationResult === "REJECTED"
            ? "ACTION_REQUIRED"
            : "EXCEPTION";
      checklistItem.updatedAt = timestamp;
      application.updatedAt = timestamp;

      return {
        document: clone(document),
        checklistItem: clone(checklistItem),
        message: UPLOAD_MESSAGES[outcome.validationResult],
      };
    }, { minLatencyMs: 900, maxLatencyMs: 1600 });
  },

  async listApplicationDocuments(applicationId) {
    if (isLiveBackend()) {
      return await apiRequest(`/applications/${encodeURIComponent(applicationId)}/documents`);
    }

    return mockRequest(() => {
      const user = getMockCurrentUserSync();
      if (!user) throw new ApiError(401, "UNAUTHENTICATED", "No active session.");
      const application = getOwnedApplicationForRole(applicationId, user, user.role);
      const db = getDb();
      const items = db.documents
        .filter((entry) => entry.applicationId === application.id)
        .sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
      return { items: clone(items) };
    });
  },
};
