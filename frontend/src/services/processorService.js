import { STAGE_LABELS } from "../constants/stages";
import { getDb, nextId } from "../mock/db";
import { getMockCurrentUserSync } from "./authService";
import { itemsFor, toSummary, toDetail } from "./applicationService";
import { ApiError, clone, mockRequest, nowIso, paginate } from "../mock/simulatedApi";
import { apiRequest, isLiveBackend } from "./apiClient";

function requireProcessor() {
  const user = getMockCurrentUserSync();
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "No active session.");
  if (user.role !== "PROCESSOR") {
    throw new ApiError(403, "FORBIDDEN", "Only the processing team can perform stage transitions.");
  }
  return user;
}

function getApplication(applicationId) {
  const application = getDb().applications.find((entry) => entry.id === applicationId);
  if (!application) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.");
  }
  return application;
}

function assertValuationDate(value) {
  const text = String(value ?? "").trim();
  const parsed = new Date(text);
  if (!text || Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, "VALIDATION_ERROR", "Request validation failed.", [
      { field: "valuationDate", message: "Enter a valid date and time." },
    ]);
  }
  return parsed.toISOString();
}

function recordTransition(application, targetStage, changedBy) {
  const db = getDb();
  const timestamp = nowIso();
  const previousEntries = db.stageHistory
    .filter((entry) => entry.applicationId === application.id)
    .sort((a, b) => (a.changedAt < b.changedAt ? 1 : -1));
  const previousStage = previousEntries.length ? previousEntries[0].newStage : null;
  application.currentStage = targetStage;
  application.updatedAt = timestamp;
  const stageHistory = {
    id: nextId("SHV"),
    applicationId: application.id,
    previousStage,
    newStage: targetStage,
    changedAt: timestamp,
    changedBy,
    reason: null,
  };
  db.stageHistory.push(stageHistory);
  const notification = {
    id: nextId("NTF"),
    applicationId: application.id,
    recipientUserId: application.applicantId,
    type: "STAGE_CHANGED",
    title: "Application stage updated",
    message: `Your application moved to "${STAGE_LABELS[targetStage]}".`,
    isRead: false,
    createdAt: timestamp,
  };
  db.notifications.push(notification);
  return { stageHistory, notification };
}

export const processorService = {
  async listActiveApplications(page = 1, pageSize = 20, search = "") {
    if (isLiveBackend()) {
      const searchParam = search && search.trim() ? `&search=${encodeURIComponent(search.trim())}` : "";
      return await apiRequest(`/processor/applications?page=${page}&pageSize=${pageSize}${searchParam}`);
    }

    return mockRequest(() => {
      requireProcessor();
      const db = getDb();
      let active = db.applications.filter((entry) => entry.status === "ACTIVE");
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        active = active.filter((entry) => {
          const user = db.users.find((u) => u.id === entry.applicantId);
          return (
            (entry.id && entry.id.toLowerCase().includes(q)) ||
            (user?.name && user.name.toLowerCase().includes(q)) ||
            (user?.email && user.email.toLowerCase().includes(q))
          );
        });
      }
      active.sort((a, b) => (new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)));
      return paginate(active.map(toSummary), page, pageSize);
    });
  },

  async getApplicationDetail(applicationId) {
    if (isLiveBackend()) {
      return await apiRequest(`/processor/applications/${encodeURIComponent(applicationId)}`);
    }

    return mockRequest(() => {
      requireProcessor();
      const application = getApplication(applicationId);
      return toDetail(application);
    });
  },

  async transitionStage(applicationId, body) {
    if (isLiveBackend()) {
      return await apiRequest(`/processor/applications/${encodeURIComponent(applicationId)}/transitions`, {
        method: "POST",
        body,
      });
    }

    return mockRequest(() => {
      const user = requireProcessor();
      const application = getApplication(applicationId);
      const targetStage = body?.targetStage;

      if (application.status !== "ACTIVE") {
        throw new ApiError(409, "INVALID_STATE", "Only ACTIVE applications can be transitioned.");
      }
      if (targetStage === "DOCUMENT_COLLECTION") {
        throw new ApiError(
          400,
          "STAGE_TRANSITION_NOT_ALLOWED",
          "DOCUMENT_COLLECTION is entered automatically when the application is submitted and cannot be requested."
        );
      }
      if (targetStage === "DOCUMENT_VERIFICATION") {
        if (application.currentStage !== "DOCUMENT_COLLECTION") {
          throw new ApiError(
            409,
            "STAGE_TRANSITION_NOT_ALLOWED",
            "DOCUMENT_VERIFICATION can only be requested while the application is in DOCUMENT_COLLECTION."
          );
        }
        const outstanding = itemsFor(application.id).filter(
          (entry) => entry.status !== "SATISFIED"
        );
        if (outstanding.length > 0) {
          throw new ApiError(
            409,
            "MANDATORY_ITEMS_OUTSTANDING",
            "All mandatory checklist items must be SATISFIED before document verification.",
            outstanding.map((entry) => ({ field: "checklist", message: `${entry.type} is ${entry.status}.` }))
          );
        }
        recordTransition(application, "DOCUMENT_VERIFICATION", user.id);
        return transitionResponse(application);
      }
      if (targetStage === "VALUATION_BOOKED") {
        if (application.currentStage !== "DOCUMENT_VERIFICATION") {
          throw new ApiError(
            409,
            "STAGE_TRANSITION_NOT_ALLOWED",
            "VALUATION_BOOKED can only be requested while the application is in DOCUMENT_VERIFICATION."
          );
        }
        const valuationDate = assertValuationDate(body?.valuationDate);
        recordTransition(application, "VALUATION_BOOKED", user.id);
        application.valuationDate = valuationDate;
        return transitionResponse(application);
      }
      if (targetStage === "READY_FOR_BANK_ASSESSMENT") {
        if (application.currentStage !== "VALUATION_BOOKED") {
          throw new ApiError(
            409,
            "STAGE_TRANSITION_NOT_ALLOWED",
            "READY_FOR_BANK_ASSESSMENT can only be requested while the application is in VALUATION_BOOKED."
          );
        }
        const valuationDate = assertValuationDate(body?.valuationDate);
        recordTransition(application, "READY_FOR_BANK_ASSESSMENT", user.id);
        application.valuationDate = valuationDate;
        return transitionResponse(application);
      }
      throw new ApiError(400, "STAGE_TRANSITION_NOT_ALLOWED", "Unknown target stage.");
    });
  },
};

function transitionResponse(application) {
  const db = getDb();
  const stageHistory = db.stageHistory
    .filter((entry) => entry.applicationId === application.id)
    .sort((a, b) => (a.changedAt < b.changedAt ? 1 : -1))[0];
  const notification = db.notifications
    .filter((entry) => entry.applicationId === application.id)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
  return {
    application: toSummary(application),
    stageHistory: clone(stageHistory),
    notification: clone(notification),
  };
}
