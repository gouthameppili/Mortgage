"use strict";

const { Router } = require("express");
const multer = require("multer");
const controller = require("../controllers/applicationController");
const documentController = require("../controllers/documentController");
const copilotController = require("../controllers/copilotController");
const { requireRoles } = require("../middleware/authorize");
const { authenticate } = require("../middleware/authenticate");
const { validate } = require("../validators/validate");
const {
  createApplicationSchema,
  paginationSchema,
} = require("../validators/applicationSchemas");
const {
  copilotQuestionSchema,
  copilotPaginationSchema,
} = require("../validators/copilotSchemas");
const { MAX_FILE_SIZE_BYTES } = require("../lib/pdfGuard");

const router = Router();

router.use(authenticate);

// PDF uploads are held in memory (10 MB cap) and validated (signature + size)
// before anything is persisted; oversized uploads abort at the multer limit.
const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1 },
});

router.post("/", requireRoles("APPLICANT"), validate("body", createApplicationSchema), controller.create);
router.get("/", requireRoles("APPLICANT"), validate("query", paginationSchema), controller.list);
router.get("/:applicationId", requireRoles("APPLICANT"), controller.getOwn);
router.post("/:applicationId/submit", requireRoles("APPLICANT"), controller.submit);
router.post(
  "/:applicationId/checklist-items/:checklistItemId/documents",
  requireRoles("APPLICANT"),
  uploadMiddleware.single("file"),
  documentController.upload
);
router.get("/:applicationId/documents", requireRoles("APPLICANT"), documentController.list);
// Stage history is visible to the owning applicant, the assigned officer and
// any processor — role resolution happens in the service.
router.get("/:applicationId/stage-history", controller.stageHistory);

// Status Copilot (Phase 5): applicant-only conversation for one owned
// application; ownership is enforced again in the service (IDOR). Express 5
// does not merge mount-path params into use()-mounted sub-routers, so the
// routes are registered here with their full paths.
router.get(
  "/:applicationId/copilot/messages",
  requireRoles("APPLICANT"),
  validate("query", copilotPaginationSchema),
  copilotController.list
);
router.post(
  "/:applicationId/copilot/messages",
  requireRoles("APPLICANT"),
  validate("body", copilotQuestionSchema),
  copilotController.ask
);

module.exports = router;
