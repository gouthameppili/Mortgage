"use strict";

const { ApiError } = require("../lib/errors");
const { verifyToken } = require("../lib/tokens");

/**
 * Authentication middleware: establishes WHO the caller is from a valid JWT.
 * Authorization (role checks) is a separate middleware.
 *
 * On success attaches req.user = { id, role } taken exclusively from trusted
 * token claims. Never trusts role data from the request body or query.
 */
function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (!scheme || scheme.toLowerCase() !== "bearer" || !token) {
    return next(ApiError.unauthenticated("Missing or invalid JWT"));
  }

  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, role: payload.role };
    return next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return next(ApiError.unauthenticated("Token expired"));
    }
    return next(ApiError.unauthenticated("Missing or invalid JWT"));
  }
}

module.exports = { authenticate };
