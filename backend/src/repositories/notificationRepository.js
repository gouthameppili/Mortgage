"use strict";

const prisma = require("../lib/prisma");
const { NOTIFICATION_STAGE_CHANGED_TITLE, STAGE_LABELS } = require("../lib/checklistDefinitions");

/**
 * Notification creation (stage changes) and applicant notification management.
 */
const notificationRepository = {
  /** Unread STAGE_CHANGED notification for the owning applicant. */
  async createStageChanged(client, applicationId, recipientUserId, newStageName) {
    return client.notification.create({
      data: {
        applicationId,
        recipientUserId,
        type: "STAGE_CHANGED",
        title: NOTIFICATION_STAGE_CHANGED_TITLE,
        message: `Your application moved to "${STAGE_LABELS[newStageName] || newStageName}".`,
        isRead: false,
      },
    });
  },

  async listForRecipient(recipientUserId, { skip, take }) {
    const [items, total] = await prisma.$transaction([
      prisma.notification.findMany({
        where: { recipientUserId },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.notification.count({ where: { recipientUserId } }),
    ]);
    return { items, total };
  },

  async findById(id) {
    return prisma.notification.findUnique({ where: { id } });
  },

  async markRead(id) {
    return prisma.notification.update({ where: { id }, data: { isRead: true } });
  },
};

module.exports = notificationRepository;
