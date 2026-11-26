import { getDb } from "../mock/db";
import { getMockCurrentUserSync } from "./authService";
import { ApiError, clone, mockRequest, paginate } from "../mock/simulatedApi";
import { apiRequest, isLiveBackend } from "./apiClient";

function requireApplicant() {
  const user = getMockCurrentUserSync();
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "No active session.");
  if (user.role !== "APPLICANT") {
    throw new ApiError(403, "FORBIDDEN", "Only applicants have notifications.");
  }
  return user;
}

export const notificationService = {
  async listNotifications(page = 1, pageSize = 20) {
    if (isLiveBackend()) {
      return await apiRequest(`/notifications?page=${page}&pageSize=${pageSize}`);
    }

    return mockRequest(() => {
      const user = requireApplicant();
      const db = getDb();
      const mine = db.notifications
        .filter((entry) => entry.recipientUserId === user.id)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      return paginate(mine.map(clone), page, pageSize);
    });
  },

  async markNotificationRead(notificationId) {
    if (isLiveBackend()) {
      return await apiRequest(`/notifications/${encodeURIComponent(notificationId)}`, {
        method: "PATCH",
        body: { read: true },
      });
    }

    return mockRequest(() => {
      const user = requireApplicant();
      const db = getDb();
      const notification = db.notifications.find((entry) => entry.id === notificationId);
      if (!notification || notification.recipientUserId !== user.id) {
        throw new ApiError(404, "NOT_FOUND", "Notification not found.");
      }
      notification.isRead = true;
      return clone(notification);
    });
  },
};
