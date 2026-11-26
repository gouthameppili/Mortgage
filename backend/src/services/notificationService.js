"use strict";

const { ApiError } = require("../lib/errors");
const notificationRepository = require("../repositories/notificationRepository");
const { notificationToApi } = require("../lib/serializers");

/**
 * Applicant notification management (contract: Notifications tag). Applicants
 * see and update only their own notifications (IDOR protected).
 */
const notificationService = {
  async listOwnNotifications(user, { page, pageSize }) {
    const { items, total } = await notificationRepository.listForRecipient(user.id, {
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return {
      items: items.map(notificationToApi),
      page,
      pageSize,
      total,
    };
  },

  async markRead(user, notificationId) {
    const notification = await notificationRepository.findById(notificationId);
    if (!notification) throw ApiError.notFound("Notification not found");
    if (notification.recipientUserId !== user.id) throw ApiError.forbidden();
    const updated = await notificationRepository.markRead(notificationId);
    return notificationToApi(updated);
  },
};

module.exports = notificationService;
