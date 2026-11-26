"use strict";

const { Router } = require("express");
const controller = require("../controllers/officerController");
const { requireRoles } = require("../middleware/authorize");
const { authenticate } = require("../middleware/authenticate");
const { validate } = require("../validators/validate");
const { officerReviewSchema, paginationSchema } = require("../validators/applicationSchemas");
const router = Router();

router.use(authenticate);
// All officer endpoints require the OFFICER role.
router.use(requireRoles("OFFICER"));

router.get("/applications", validate("query", paginationSchema), controller.list);
router.get("/applications/:applicationId", controller.getDetail);
router.post(
  "/applications/:applicationId/checklist-items/:checklistItemId/review",
  validate("body", officerReviewSchema),
  controller.review
);

module.exports = router;
