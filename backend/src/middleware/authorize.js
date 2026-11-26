"use strict";

const { ApiError } = require("../lib/errors");

/**
 * Authorization middleware factory: restricts a route to the given roles.
 * Must run after `authenticate`. The decision uses req.user.role, which comes
 * only from verified JWT claims — a client cannot override it via body/query.
 *
 * @param {...string} allowedRoles e.g. requireRoles("OFFICER", "PROCESSOR")
 */
function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.id) {
      return next(ApiError.unauthenticated());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden());
    }
    return next();
  };
}

module.exports = { requireRoles };
