import { getDb } from "../mock/db";
import { ApiError } from "../mock/simulatedApi";

export function getOwnedApplicationForRole(applicationId, user, expectedRole) {
  if (user.role !== expectedRole) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this application.");
  }
  const application = getDb().applications.find((entry) => entry.id === applicationId);
  if (!application) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.");
  }
  if (expectedRole === "APPLICANT" && application.applicantId !== user.id) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.");
  }
  if (expectedRole === "OFFICER" && application.officerId !== user.id) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.");
  }
  return application;
}
