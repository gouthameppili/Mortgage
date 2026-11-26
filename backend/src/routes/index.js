"use strict";

const { Router } = require("express");

const authRoutes = require("./authRoutes");
const healthRoutes = require("./healthRoutes");
const applicationRoutes = require("./applicationRoutes");
const documentRoutes = require("./documentRoutes");
const officerRoutes = require("./officerRoutes");
const processorRoutes = require("./processorRoutes");
const notificationRoutes = require("./notificationRoutes");

const router = Router();

router.use("/auth", authRoutes);
router.use("/", healthRoutes);
router.use("/applications", applicationRoutes);
router.use("/documents", documentRoutes);
router.use("/officer", officerRoutes);
router.use("/processor", processorRoutes);
router.use("/notifications", notificationRoutes);

module.exports = router;
