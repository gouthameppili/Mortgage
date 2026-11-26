"use strict";

const notificationService = require("../services/notificationService");

async function list(req, res) {
  const result = await notificationService.listOwnNotifications(req.user, req.validatedQuery);
  res.status(200).json(result);
}

async function markRead(req, res) {
  const notification = await notificationService.markRead(req.user, req.params.notificationId);
  res.status(200).json(notification);
}

module.exports = { list, markRead };
