"use strict";

const { z } = require("zod");

/**
 * Request schemas for the Authentication tag of the approved OpenAPI contract
 * (bnk-07-openapi-v1.yaml). strict() mirrors additionalProperties: false.
 */
const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8),
    phone: z.string().max(20).optional(),
    dateOfBirth: z.string().date().optional(),
    address: z.string().max(500).optional(),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(1),
  })
  .strict();

module.exports = { registerSchema, loginSchema };
