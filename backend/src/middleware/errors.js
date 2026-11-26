"use strict";

const logger = require("../logger");
const { ApiError } = require("../lib/errors");

/**
 * Centralized error handling producing the approved ApiError envelope:
 * { error: { code, message, details?, requestId? } }
 * Never leaks stack traces, database internals or secrets to clients.
 */

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = 500;
  let code = "INTERNAL_ERROR"; // not in the approved enum; reported for approval
  let message = "Internal server error";
  let details;

  if (err instanceof ApiError) {
    status = err.status;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err && err.code === "P2002") {
    // Prisma unique-constraint violation -> duplicate/conflicting data.
    status = 409;
    code = "CONFLICT";
    message = "Resource already exists";
  } else if (err && err.type === "entity.parse.failed") {
    status = 400;
    code = "VALIDATION_ERROR";
    message = "Malformed JSON body";
  } else if (err && err.type === "entity.too.large") {
    status = 400;
    code = "VALIDATION_ERROR";
    message = "Request body too large";
  } else if (err && err.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      status = 413;
      code = "FILE_TOO_LARGE";
      message = "File exceeds the 10 MB limit";
    } else {
      status = 400;
      code = "VALIDATION_ERROR";
      message = "File upload failed";
    }
  }

  if (status >= 500) {
    logger.error({ err }, "unhandled error");
  } else {
    logger.warn({ errCode: code, path: req.originalUrl }, "request failed");
  }

  res.status(status).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      requestId: req.id,
    },
  });
}

function notFoundHandler(req, res) {
  const err = ApiError.notFound("Route not found");
  res.status(err.status).json({
    error: { code: err.code, message: err.message, requestId: req.id },
  });
}

module.exports = { errorHandler, notFoundHandler };
