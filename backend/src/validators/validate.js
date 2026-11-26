"use strict";

const { ApiError } = require("../lib/errors");

/**
 * Validation middleware factory. Runs the Zod schema over the given request
 * part and converts failures into the approved VALIDATION_ERROR shape with
 * per-field details.
 *
 * @param {"body"|"query"|"params"} property
 * @param {import("zod").ZodTypeAny} schema
 */
function validate(property, schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req[property]);
    if (result.success) {
      // Express 5 re-parses req.query on every access (getter-only), so parsed
      // query values must be stashed instead of assigned back.
      if (property === "query") {
        req.validatedQuery = result.data;
      } else {
        req[property] = result.data;
      }
      return next();
    }
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join(".") || property,
      message: issue.message,
      code: issue.code,
    }));
    return next(ApiError.validation("Request validation failed", details));
  };
}

module.exports = { validate };
