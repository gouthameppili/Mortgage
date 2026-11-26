"use strict";

const { Router } = require("express");
const controller = require("../controllers/notificationController");
const { requireRoles } = require("../middleware/authorize");
const { authenticate } = require("../middleware/authenticate");
const { validate } = require("../validators/validate");
const { paginationSchema, markNotificationReadSchema } = require("../validators/applicationSchemas");

const router = Router();

router.use(authenticate);
// Notifications belong to applicants (contract: listApplicantNotifications).
router.use(requireRoles("APPLICANT"));

router.get("/", validate("query", paginationSchema), controller.list);
router.patch("/:notificationId", validate("body", markNotificationReadSchema), controller.markRead);

module.exports = router;
