"use strict";

const { z } = require("zod");

/**
 * Request schemas for the Phase 5 Copilot endpoints, matching the approved
 * OpenAPI contract (CopilotQuestionRequest: message 1..4000 chars,
 * additionalProperties: false). The approved pagination contract is reused
 * for conversation retrieval.
 */

const copilotQuestionSchema = z
  .object({
    message: z.string().trim().min(1).max(4000),
  })
  .strict();

const copilotPaginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strip();

module.exports = { copilotQuestionSchema, copilotPaginationSchema };
