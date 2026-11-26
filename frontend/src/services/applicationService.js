import { CHECKLIST_TYPES, CHECKLIST_TYPE_DESCRIPTIONS } from "../constants/documentTypes";
import { APPLICATION_STAGES } from "../constants/stages";
import { getDb, findUserById, nextId } from "../mock/db";
import { getMockCurrentUserSync } from "./authService";
import { ApiError, clone, mockRequest, nowIso, paginate } from "../mock/simulatedApi";
import { apiRequest, isLiveBackend } from "./apiClient";

function requireApplicant() {
  const user = getMockCurrentUserSync();
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "No active session.");
  if (user.role !== "APPLICANT") {
    throw new ApiError(403, "FORBIDDEN", "Only applicants can access their applications.");
  }
  return user;
}

function getOwnedApplication(applicationId, user) {
  const db = getDb();
  const application = db.applications.find((entry) => entry.id === applicationId);
  if (!application || application.applicantId !== user.id) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.");
  }
  return application;
}

function itemsFor(applicationId) {
  return getDb().checklistItems.filter((entry) => entry.applicationId === applicationId);
}

function toSummary(application) {
  const items = itemsFor(application.id);
  const applicant = findUserById(application.applicantId);
  const outstandingMandatoryCount = items.filter((entry) => entry.status !== "SATISFIED").length;
  const needsAttention =
    application.status === "ON_HOLD" ||
    items.some((entry) => entry.status === "ACTION_REQUIRED" || entry.status === "EXCEPTION");
  const serialized = clone(application);
  // officerId is internal routing state; the approved ApplicationSummary
  // contract does not expose the assigned officer.
  delete serialized.officerId;
  return {
    ...serialized,
    applicantName: applicant ? applicant.name : application.applicantId,
    applicantEmail: applicant ? applicant.email : null,
    outstandingMandatoryCount,
    needsAttention,
  };
}

function toDetail(application) {
  const summary = toSummary(application);
  const checklist = clone(itemsFor(application.id));
  return { ...summary, checklist };
}

function assertCreatePayload(payload) {
  const details = [];
  const address = String(payload.propertyAddress ?? "").trim();
  if (address.length < 5 || address.length > 500) {
    details.push({ field: "propertyAddress", message: "Property address must be 5-500 characters." });
  }
  if (!["APARTMENT", "INDEPENDENT_HOUSE", "VILLA", "PLOT", "OTHER"].includes(payload.propertyType)) {
    details.push({ field: "propertyType", message: "Select a valid property type." });
  }
  for (const field of ["estimatedPropertyValuePaise", "requestedLoanAmountPaise"]) {
    const value = payload[field];
    if (!Number.isInteger(value) || value < 1) {
      details.push({ field, message: "Enter an amount greater than zero." });
    }
  }
  if (details.length > 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Request validation failed.", details);
  }
}

function assignOfficer() {
  const db = getDb();
  const officers = db.users.filter((user) => user.role === "OFFICER");
  if (officers.length === 0) {
    throw new ApiError(409, "CONFLICT", "No officer is available to review applications.");
  }
  let best = null;
  let bestCount = Number.POSITIVE_INFINITY;
  for (const officer of officers) {
    const load = db.applications.filter(
      (entry) => entry.officerId === officer.id && entry.status === "ACTIVE"
    ).length;
    if (load < bestCount) {
      best = officer;
      bestCount = load;
    }
  }
  return best.id;
}

export const applicationService = {
  async listMyApplications(page = 1, pageSize = 20) {
    if (isLiveBackend()) {
      return await apiRequest(`/applications?page=${page}&pageSize=${pageSize}`);
    }
    return mockRequest(() => {
      const user = requireApplicant();
      const db = getDb();
      const mine = db.applications
        .filter((entry) => entry.applicantId === user.id)
        .sort((a, b) => (new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)));
      return paginate(mine.map(toSummary), page, pageSize);
    });
  },

  async getApplicationDetail(applicationId) {
    if (isLiveBackend()) {
      return await apiRequest(`/applications/${encodeURIComponent(applicationId)}`);
    }
    return mockRequest(() => {
      const user = requireApplicant();
      const application = getOwnedApplication(applicationId, user);
      return toDetail(application);
    });
  },

  async createApplication(payload) {
    if (isLiveBackend()) {
      return await apiRequest("/applications", { method: "POST", body: payload });
    }
    return mockRequest(() => {
      const user = requireApplicant();
      assertCreatePayload(payload);
      const db = getDb();
      const timestamp = nowIso();
      const application = {
        id: nextId("HVA"),
        applicantId: user.id,
        officerId: null,
        propertyAddress: String(payload.propertyAddress).trim(),
        propertyType: payload.propertyType,
        estimatedPropertyValuePaise: payload.estimatedPropertyValuePaise,
        requestedLoanAmountPaise: payload.requestedLoanAmountPaise,
        status: "DRAFT",
        currentStage: null,
        valuationDate: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      db.applications.push(application);
      return clone(application);
    });
  },

  async submitApplication(applicationId) {
    if (isLiveBackend()) {
      return await apiRequest(`/applications/${encodeURIComponent(applicationId)}/submit`, { method: "POST" });
    }
    return mockRequest(() => {
      const user = requireApplicant();
      const db = getDb();
      const application = getOwnedApplication(applicationId, user);
      if (application.status !== "DRAFT") {
        throw new ApiError(409, "CONFLICT", "Only a draft application can be submitted.");
      }
      const officerId = assignOfficer();
      const timestamp = nowIso();
      application.status = "ACTIVE";
      application.currentStage = "DOCUMENT_COLLECTION";
      application.officerId = officerId;
      application.updatedAt = timestamp;
      db.stageHistory.push(
        {
          id: nextId("SHV"),
          applicationId: application.id,
          previousStage: null,
          newStage: "APPLICATION_SUBMITTED",
          changedAt: timestamp,
          changedBy: user.id,
          reason: null,
        },
        {
          id: nextId("SHV"),
          applicationId: application.id,
          previousStage: "APPLICATION_SUBMITTED",
          newStage: "DOCUMENT_COLLECTION",
          changedAt: timestamp,
          changedBy: user.id,
          reason: null,
        }
      );
      for (const type of CHECKLIST_TYPES) {
        db.checklistItems.push({
          id: `${application.id}-${type}`,
          applicationId: application.id,
          type,
          description: CHECKLIST_TYPE_DESCRIPTIONS[type],
          isMandatory: true,
          status: "PENDING",
          latestDocumentId: null,
          latestValidationResult: null,
          reason: null,
          reviewedBy: null,
          reviewedDocumentId: null,
          reviewedAt: null,
          reviewReason: null,
          reviewDecision: null,
          createdAt: timestamp,
          updatedAt: timestamp,
        });
      }
      return toDetail(application);
    });
  },

  async getStageHistory(applicationId) {
    if (isLiveBackend()) {
      return await apiRequest(`/applications/${encodeURIComponent(applicationId)}/stage-history`);
    }
    return mockRequest(() => {
      const user = getMockCurrentUserSync();
      if (!user) throw new ApiError(401, "UNAUTHENTICATED", "No active session.");
      const db = getDb();
      const application = db.applications.find((entry) => entry.id === applicationId);
      if (!application) throw ApiError.notFound("Application not found.");
      const isOwner = user.role === "APPLICANT" && application.applicantId === user.id;
      const isAssignedOfficer = user.role === "OFFICER" && application.officerId === user.id;
      const isProcessor = user.role === "PROCESSOR";
      if (!isOwner && !isAssignedOfficer && !isProcessor) {
        throw new ApiError(404, "NOT_FOUND", "Application not found.");
      }
      const items = db.stageHistory
        .filter((entry) => entry.applicationId === applicationId)
        .sort((a, b) => {
          if (a.changedAt !== b.changedAt) return a.changedAt < b.changedAt ? 1 : -1;
          const stageIndex = (stage) => (stage ? APPLICATION_STAGES.indexOf(stage) : -1);
          return stageIndex(b.newStage) - stageIndex(a.newStage);
        });
      return { items: clone(items) };
    });
  },
};

export { toSummary, toDetail, itemsFor };
