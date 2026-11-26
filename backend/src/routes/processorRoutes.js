"use strict";

const { Router } = require("express");
const controller = require("../controllers/processorController");
const { requireRoles } = require("../middleware/authorize");
const { authenticate } = require("../middleware/authenticate");
const { validate } = require("../validators/validate");
const { transitionSchema, paginationSchema } = require("../validators/applicationSchemas");

const router = Router();

router.use(authenticate);
// All processor endpoints require the PROCESSOR role.
router.use(requireRoles("PROCESSOR"));

router.get("/applications", validate("query", paginationSchema), controller.list);
router.get("/applications/:applicationId", controller.getDetail);
router.post(
  "/applications/:applicationId/transitions",
  validate("body", transitionSchema),
  controller.transition
);

module.exports = router;
