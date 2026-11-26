import { getDb, findUserById } from "../mock/db";
import { getMockCurrentUserSync } from "./authService";
import { getOwnedApplicationForRole } from "./access";
import { itemsFor, toSummary } from "./applicationService";
import { ApiError, clone, mockRequest, nowIso, paginate as paginateExport } from "../mock/simulatedApi";
import { apiRequest, isLiveBackend } from "./apiClient";

function requireOfficer() {
  const user = getMockCurrentUserSync();
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "No active session.");
  if (user.role !== "OFFICER") {
    throw new ApiError(403, "FORBIDDEN", "Only mortgage officers can access this area.");
  }
  return user;
}

export const officerService = {
  async listAssignedApplications(page = 1, pageSize = 20) {
    if (isLiveBackend()) {
      return await apiRequest(`/officer/applications?page=${page}&pageSize=${pageSize}`);
    }

    return mockRequest(() => {
      const user = requireOfficer();
      const db = getDb();
      const assigned = db.applications
        .filter((entry) => entry.officerId === user.id && entry.status === "ACTIVE")
        .sort((a, b) => (new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)));
      return paginateExport(assigned.map(toSummary), page, pageSize);
    });
  },

  async getAssignedApplicationDetail(applicationId) {
    if (isLiveBackend()) {
      return await apiRequest(`/officer/applications/${encodeURIComponent(applicationId)}`);
    }

    return mockRequest(() => {
      const user = requireOfficer();
      const application = getOwnedApplicationForRole(applicationId, user, "OFFICER");
      const detail = buildDetail(application);
      return detail;
    });
  },

  async reviewChecklistException(applicationId, checklistItemId, { documentId, decision, reason }) {
    if (isLiveBackend()) {
      return await apiRequest(
        `/officer/applications/${encodeURIComponent(applicationId)}/checklist-items/${encodeURIComponent(checklistItemId)}/review`,
        {
          method: "POST",
          body: { documentId, decision, reason },
        }
      );
    }

    return mockRequest(() => {
      const user = requireOfficer();
      const application = getOwnedApplicationForRole(applicationId, user, "OFFICER");
      const db = getDb();
      const checklistItem = db.checklistItems.find(
        (entry) => entry.id === checklistItemId && entry.applicationId === application.id
      );
      if (!checklistItem) {
        throw new ApiError(404, "NOT_FOUND", "Checklist item not found.");
      }
      if (checklistItem.status !== "EXCEPTION") {
        throw new ApiError(
          409,
          "REVIEW_NOT_ALLOWED",
          "Only EXCEPTION checklist items can be manually reviewed."
        );
      }
      const reasonText = String(reason ?? "").trim();
      if (!reasonText || reasonText.length > 2000) {
        throw new ApiError(400, "VALIDATION_ERROR", "Request validation failed.", [
          { field: "reason", message: "A review reason between 1 and 2000 characters is required." },
        ]);
      }
      if (!["SATISFIED", "ACTION_REQUIRED"].includes(decision)) {
        throw new ApiError(400, "VALIDATION_ERROR", "Request validation failed.", [
          { field: "decision", message: "Decision must be SATISFIED or ACTION_REQUIRED." },
        ]);
      }
      const itemDocuments = db.documents
        .filter((entry) => entry.checklistItemId === checklistItem.id)
        .sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
      const latest = itemDocuments[0] || null;
      if (!latest || latest.id !== documentId) {
        throw new ApiError(
          409,
          "STALE_DOCUMENT",
          "The applicant uploaded a newer document for this item. Review the latest version instead."
        );
      }
      if (latest.validationResult !== "EXCEPTION") {
        throw new ApiError(
          409,
          "REVIEW_NOT_ALLOWED",
          "The latest document for this item is not an EXCEPTION result."
        );
      }
      const timestamp = nowIso();
      checklistItem.status = decision;
      checklistItem.reviewedBy = user.id;
      checklistItem.reviewedDocumentId = documentId;
      checklistItem.reviewedAt = timestamp;
      checklistItem.reviewReason = reasonText;
      checklistItem.reviewDecision = decision;
      checklistItem.updatedAt = timestamp;
      application.updatedAt = timestamp;
      return clone(checklistItem);
    });
  },
};

export function buildDetail(application) {
  const db = getDb();
  const officer = findUserById(application.officerId);
  const documents = db.documents
    .filter((entry) => entry.applicationId === application.id)
    .sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
  return {
    ...toSummary(application),
    reviewedByOfficerName: officer ? officer.name : null,
    checklist: clone(itemsFor(application.id)),
    documents: clone(documents),
  };
}
