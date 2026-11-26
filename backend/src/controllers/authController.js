"use strict";

const authService = require("../services/authService");

/**
 * HTTP layer for the Authentication tag. No business logic here; services own
 * decisions, repositories own data access.
 */
async function register(req, res) {
  const result = await authService.register(req.body);
  res.status(201).json(result);
}

async function login(req, res) {
  const result = await authService.login(req.body);
  res.status(200).json(result);
}

async function me(req, res) {
  const user = await authService.getMe(req.user.id);
  res.status(200).json(user);
}

module.exports = { register, login, me };
