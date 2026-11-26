"use strict";

const { Router } = require("express");
const controller = require("../controllers/documentController");
const { authenticate } = require("../middleware/authenticate");

/**
 * GET /api/documents/:documentId/file — role/ownership resolution happens in
 * the service (applicant owner or the assigned officer of the parent
 * application only, per the approved contract).
 */
const router = Router();

router.use(authenticate);
router.get("/:documentId/file", controller.file);

module.exports = router;
