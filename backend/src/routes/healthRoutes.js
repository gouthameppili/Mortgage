"use strict";

const { Router } = require("express");

const router = Router();

// Basic API liveness only, per the approved OpenAPI contract
// (GET /api/health: {status, timestamp}; does not claim DB or AI-service health).
router.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

module.exports = router;
