"use strict";

require("dotenv").config();

const { z } = require("zod");

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  // Essential Phase 2 configuration: fail fast when missing.
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(1, "JWT_SECRET is required"),
  JWT_EXPIRES_IN: z.string().default("8h"),
  // Retained from Phase 1 (used by later phases / connectivity checks).
  AI_SERVICE_URL: z.string().url().default("http://localhost:8000"),
  OLLAMA_BASE_URL: z.string().url().default("http://127.0.0.1:11434"),
  UPLOAD_DIR: z.string().default("../storage/uploads"),
  PROCESSED_DIR: z.string().default("../storage/processed"),
  // Development seed accounts (Phase 2 seed script).
  SEED_OFFICER_EMAIL: z.string().email().default("officer@haven.test"),
  SEED_OFFICER_PASSWORD: z.string().min(8).default("Officer@Dev123"),
  SEED_PROCESSOR_EMAIL: z.string().email().default("processor@haven.test"),
  SEED_PROCESSOR_PASSWORD: z.string().min(8).default("Processor@Dev123"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

module.exports = parsed.data;
