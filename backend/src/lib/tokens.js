"use strict";

const jwt = require("jsonwebtoken");
const env = require("../config/env");

/**
 * Token creation and verification kept in one reusable module.
 * Claims: sub (user id) and role (trusted role representation).
 * Expiry comes from JWT_EXPIRES_IN (approved default: 8h).
 */
function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

/**
 * Verifies signature and expiry. Throws jwt.TokenExpiredError / jwt.JsonWebTokenError.
 * Callers translate failures into 401 UNAUTHENTICATED.
 */
function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

module.exports = { signToken, verifyToken };
