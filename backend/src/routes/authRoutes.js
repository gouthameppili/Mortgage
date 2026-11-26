"use strict";

const { Router } = require("express");
const controller = require("../controllers/authController");
const { validate } = require("../validators/validate");
const { registerSchema, loginSchema } = require("../validators/authSchemas");
const { authenticate } = require("../middleware/authenticate");

const router = Router();

router.post("/register", validate("body", registerSchema), controller.register);
router.post("/login", validate("body", loginSchema), controller.login);
router.get("/me", authenticate, controller.me);

module.exports = router;
