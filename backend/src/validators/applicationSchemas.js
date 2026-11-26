"use strict";

const { z } = require("zod");

/**
 * Request schemas for the Phase 3 endpoints of the approved OpenAPI contract.
 * strict() mirrors additionalProperties: false everywhere it applies.
 */

const propertyTypeEnum = z.enum(["APARTMENT", "INDEPENDENT_HOUSE", "VILLA", "PLOT", "OTHER"]);

const createApplicationSchema = z
  .object({
    propertyAddress: z.string().trim().min(5).max(500),
    propertyType: propertyTypeEnum,
    estimatedPropertyValuePaise: z.number().int().min(1),
    requestedLoanAmountPaise: z.number().int().min(1),
  })
  .strict();

const paginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
  })
  .strip();

const idParamSchema = z.object({}).strip();

const transitionSchema = z.discriminatedUnion("targetStage", [
  z.object({ targetStage: z.literal("DOCUMENT_VERIFICATION") }).strict(),
  z
    .object({
      targetStage: z.literal("VALUATION_BOOKED"),
      valuationDate: z.coerce.date(),
    })
    .strict(),
  z
    .object({
      targetStage: z.literal("READY_FOR_BANK_ASSESSMENT"),
      valuationDate: z.coerce.date(),
    })
    .strict(),
]);

const officerReviewSchema = z
  .object({
    documentId: z.string().min(1),
    decision: z.enum(["SATISFIED", "ACTION_REQUIRED"]),
    reason: z.string().trim().min(1).max(2000),
  })
  .strict();

const markNotificationReadSchema = z.object({ isRead: z.literal(true) }).strict();

module.exports = {
  createApplicationSchema,
  paginationSchema,
  idParamSchema,
  transitionSchema,
  officerReviewSchema,
  markNotificationReadSchema,
};
