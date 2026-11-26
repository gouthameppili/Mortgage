"use strict";

/**
 * Application error type carrying an HTTP status and the approved API error code.
 * Codes mirror the ApiError schema in CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml.
 */
class ApiError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} code machine-readable error code
   * @param {string} message human-readable message
   * @param {Array<{field?: string, message: string, code?: string}>} [details]
   */
  constructor(status, code, message, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static validation(message = "Request validation failed", details) {
    return new ApiError(400, "VALIDATION_ERROR", message, details);
  }

  static unauthenticated(message = "Missing or invalid JWT") {
    return new ApiError(401, "UNAUTHENTICATED", message);
  }

  static forbidden(message = "User lacks permission or resource access") {
    return new ApiError(403, "FORBIDDEN", message);
  }

  static notFound(message = "Resource not found") {
    return new ApiError(404, "NOT_FOUND", message);
  }

  static conflict(message = "Resource state conflicts with the requested operation") {
    return new ApiError(409, "CONFLICT", message);
  }

  /** 413 - FILE_TOO_LARGE (approved upload contract: 10 MB limit). */
  static fileTooLarge(message = "File exceeds the 10 MB limit") {
    return new ApiError(413, "FILE_TOO_LARGE", message);
  }

  /** 415 - UNSUPPORTED_MEDIA_TYPE (approved upload contract: valid PDF only). */
  static unsupportedMediaType(message = "Only valid PDF files are accepted") {
    return new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", message);
  }

  /** 500 - INTERNAL_ERROR (added to the approved OpenAPI ApiError enum, P3-D-04). */
  static internal(message = "Internal server error") {
    return new ApiError(500, "INTERNAL_ERROR", message);
  }

  /** 502 - AI_SERVICE_ERROR (approved Copilot contract: internal AI service failure). */
  static aiServiceError(message = "AI service is unavailable. Please start Ollama and try again.") {
    return new ApiError(502, "AI_SERVICE_ERROR", message);
  }

  /** 504 - AI_SERVICE_TIMEOUT (approved Copilot contract: internal AI service timeout). */
  static aiServiceTimeout(message = "The assistant took too long to respond. Please try again.") {
    return new ApiError(504, "AI_SERVICE_TIMEOUT", message);
  }
}

module.exports = { ApiError };
