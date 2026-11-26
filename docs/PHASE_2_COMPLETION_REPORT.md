# Phase 2 Completion Report — Backend Foundation (Haven / BNK-07)

**Date:** 2026-11-03 · **Scope:** backend foundation only (per Phase 2 boundaries). No application/document/officer/processor/copilot/notification business endpoints were implemented.

---

## 1. Summary
Implemented the approved backend foundation on the Phase 1 scaffold: the full approved ERD as the Prisma schema (9 entities), JWT authentication (register/login/me) exactly per the approved OpenAPI contract, reusable authentication + role-authorization middleware, Zod request validation, the approved centralized error envelope, pino logging with secret/PII redaction, a safe idempotent seed (5 stages + staff accounts), and 29 passing automated tests plus live API verification.

## 2. Design documents inspected before implementation
| Document | Location | Use |
|---|---|---|
| OpenAPI contract v1.0.0 | `CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml` | API paths, schemas, error envelope, role enum, JWT Bearer |
| ERD | `CAP-DOCS/DATAMODELING/Loan Application Review Workflow-….svg` | Entities, fields, keys, 16 relationships, PII annotations |
| HLD | `CAP-DOCS/SYSTEM DESIGN/HLD.svg` | Component topology (React ↔ Node ↔ SQLite/PDF storage; Python AI service) |
| LLD 1 (Applicant), LLD 2 (Officer), LLD 3 (Processing) | `CAP-DOCS/SYSTEM DESIGN/LLD *.svg` | Auth flow, endpoint behaviours used to cross-check the contract |
| PRD v1.0 | `CAP-DOCS/PRD/….docx` | US-01 auth/role requirements; seeded staff accounts |
| Phase 1 reports | `docs/DISCOVERY_REPORT.md`, `../docs/REQUIREMENTS_DECISION_LOG.md`, `docs/PHASE_1_COMPLETION_REPORT.md` | Approved decisions (SQLite/Prisma, ports, 8h JWT, roles) |

## 3. Files created
```
backend/src/lib/prisma.js                    Prisma client singleton
backend/src/lib/errors.js                    ApiError + approved error codes/factories
backend/src/lib/tokens.js                    JWT sign/verify (single reusable module)
backend/src/lib/passwords.js                 bcrypt hash/verify wrapper (10 rounds)
backend/src/middleware/authenticate.js       JWT authentication (identity from token claims)
backend/src/middleware/authorize.js          requireRoles(...) role authorization
backend/src/middleware/errors.js             central errorHandler + notFoundHandler (approved envelope)
backend/src/validators/authSchemas.js        Zod register/login schemas (strict)
backend/src/validators/validate.js           validate(property, schema) middleware factory
backend/src/repositories/userRepository.js   User/Applicant data access (incl. atomic create)
backend/src/services/authService.js          register/login/getMe business logic
backend/src/controllers/authController.js    HTTP layer for Authentication tag
backend/src/routes/authRoutes.js             /api/auth/register|login|me wiring
backend/src/routes/healthRoutes.js           /api/health per contract
backend/src/routes/index.js                  route mounting
backend/scripts/seed.js                      idempotent seed: 5 stages + OFFICER + PROCESSOR
backend/test/…                               vitest suite (globalSetup, setup, helpers, db, auth, middleware)
```

## 4. Files modified (and why)
| File | Change |
|---|---|
| `backend/prisma/schema.prisma` | Scaffold `InfraCheck` replaced by the approved ERD entities (planned since Phase 1) |
| `backend/src/app.js` | Route mounting; 404 handler; error handler moved to `middleware/errors.js`; request-id via pino-http `genReqId` (`X-Request-Id`); removed Phase 1 AI/Ollama health probes |
| `backend/src/config/env.js` | `DATABASE_URL` + `JWT_SECRET` now required (fail-fast); `JWT_EXPIRES_IN` default 8h; added seed-account vars |
| `backend/src/logger.js` | Redaction paths extended (`req.headers.authorization`, `req.body.password`, `req.body.email`, `passwordHash`) |
| `backend/src/server.js` | Unchanged behaviour; kept |
| `backend/package.json` | Added `test` (vitest run), `db:seed` scripts; `verify` path corrected |
| `backend/.env` / `.env.example` | Added seed-account variables (placeholders only in `.env.example`) |
| `backend/scripts/verify_env.mjs` | Uses `User` instead of removed `InfraCheck`; asserts contract health shape |
| `scripts/verify-all.ps1` | Health assertion updated to contract shape (`status` + `timestamp`) |

## 5. Database entities implemented (source: approved ERD)
| Entity | Key fields (ERD-faithful) | Relations |
|---|---|---|
| User | id PK uuid · name (PII) · email (UK, PII) · passwordHash (SENSITIVE_CREDENTIAL) · role | owns/assigned/sender/reviewer/recipient references |
| Applicant | id PK · userId FK,UK · phone/dateOfBirth/address (PII) | User 1:1 (Cascade delete) |
| Stage | id PK · name (UK) · description · sequenceOrder (UK) | current_stage; previous/new stage history |
| Application | id PK · applicantId FK · assignedOfficerId FK NULL · currentStageId FK NULL · status · propertyAddress (PII) · propertyType · estimatedPropertyValue/requestedLoanAmount (BigInt, paise) · valuationDate · createdAt/updatedAt | 4 FKs + checklist/history/messages/notifications |
| StageHistory | id PK · applicationId FK · previousStageId FK NULL · newStageId FK · changedBy FK · changedAt · reason (MAY_CONTAIN_PII) | 4 FKs |
| ChecklistItem | id PK · applicationId FK · requiredDocumentType · description · status · isMandatory · reviewedBy FK NULL · reviewedDocumentId FK,UK NULL · reviewedAt/reviewReason/reviewDecision NULL · **createdAt/updatedAt (deviation, see §13)** | application, reviewer, reviewed document, uploads |
| Document | id PK · checklistItemId FK · storageKey · originalFilename (MAY_CONTAIN_PII) · mimeType · fileSize · uploadedAt · validationStatus NULL · detectedDocumentType · confidenceScore · validationReason (MAY_CONTAIN_PII) | checklistItem; reverse review link |
| Message | id PK · applicationId FK · senderId FK NULL · senderType · content (MAY_CONTAIN_PII) · createdAt | application, sender |
| Notification | id PK · applicationId FK · recipientUserId FK · type · title · message (MAY_CONTAIN_PII) · isRead · createdAt | application, recipient |

Indexes added on FK columns (`Application.applicantId/assignedOfficerId/currentStageId/status`, `StageHistory.applicationId`, `ChecklistItem.applicationId/status`, `Document.checklistItemId`, `Message.applicationId`, `Notification.recipientUserId/applicationId`). Enumerated ERD "string" fields are Prisma enums (TEXT on SQLite) with value sets from the OpenAPI contract.

## 6. Prisma migration details
- `20261103054840_init_backend_foundation` — creates all 9 tables + enums + FKs + indexes; applied with `prisma migrate dev`; client generated (`prisma-client-js`, unchanged generator)
- `20261102142313_infra_init` — Phase 1 scaffold migration (superseded; retained in history for reproducibility)
- Test database `prisma/test.db` migrated in the vitest `globalSetup` via `prisma migrate deploy`

## 7. API endpoints implemented vs OpenAPI contract
| Contract operation | Status | Notes |
|---|---|---|
| `POST /api/auth/register` | Implemented | Request schema exact (strict; optional phone/dateOfBirth/address); 201 AuthResponse; 400/409 |
| `POST /api/auth/login` | Implemented | 200 AuthResponse; 400/401 |
| `GET /api/auth/me` | Implemented | 200 User; 401 |
| `GET /api/health` | Implemented | Contract shape `{status:"ok", timestamp}` — basic liveness only |
| All other contract paths (applications, documents, officer, processor, copilot, notifications) | **Not implemented (Phase 3+ per scope)** | Unknown routes return the approved 404 envelope |

## 8. Authentication flow
1. `POST /api/auth/register` — Zod-validated strict body; email normalised (trim/lowercase); duplicate → 409 `CONFLICT` (pre-check + P2002 race fallback); bcrypt hash (10 rounds); User(role=APPLICANT, server-fixed) + optional Applicant profile created in one transaction; returns `{token, tokenType:"Bearer", user{id,name,email,role}}`.
2. `POST /api/auth/login` — Zod-validated; unknown email and wrong password return the **same** 401 `UNAUTHENTICATED` ("Invalid email or password") to prevent user enumeration; returns AuthResponse.
3. `GET /api/auth/me` — authenticated; identity resolved from token `sub`, profile fetched fresh from DB; returns the `User` schema only.
- Password hashes never appear in responses or logs; pino redacts `password`, `passwordHash`, `authorization` header, `email` fields.

## 9. JWT configuration
- HS256 via `jsonwebtoken`; secret from `JWT_SECRET` (required, env-only, never hard-coded)
- Claims: `sub` (user id), `role` (APPLICANT/OFFICER/PROCESSOR — exact approved representation), `iat`, `exp`
- Expiry: `JWT_EXPIRES_IN` default **8h** (approved D-06); verified by test (`exp-iat = 28800`)
- No refresh tokens (not in the approved design)

## 10. Authorization middleware behaviour
- `authenticate` — parses `Authorization: Bearer <token>`; missing/malformed/invalid → 401 `UNAUTHENTICATED`; expired → 401 "Token expired"; on success attaches `req.user = {id, role}` **exclusively from verified token claims**; a client-supplied `role` in body/query can never override it (proven by test).
- `requireRoles(...roles)` — must run after `authenticate`; unauthenticated → 401; disallowed role → 403 `FORBIDDEN`. Role checks are centralised; no frontend-only reliance.
- Only Phase 2-relevant wiring exists (`/api/auth/me` uses authentication). Business-endpoint permission matrices arrive with their phases.

## 11. Validation and error-handling approach
- Zod schemas per request body; `strict()` enforces `additionalProperties: false`; failures → 400 `VALIDATION_ERROR` with `details[{field, message, code}]`.
- Centralized handler maps: `ApiError` → its status/code; Prisma `P2002` → 409 `CONFLICT`; malformed JSON → 400 `VALIDATION_ERROR`; everything else → 500 with a generic message (stack traces and DB internals logged server-side only).
- Envelope: `{ error: { code, message, details?, requestId } }` with `requestId` from pino-http (also emitted as `X-Request-Id`).
- Logging: pino structured; request logs via pino-http; 4xx logged as warns without credentials; 5xx logged with error details.

## 12. Environment variables required (Phase 2)
| Var | Requirement |
|---|---|
| `DATABASE_URL` | **required** (`file:./dev.db` local) |
| `JWT_SECRET` | **required** (dev placeholder in `.env`; change before sharing) |
| `JWT_EXPIRES_IN` | optional, default `8h` |
| `PORT`, `NODE_ENV` | optional, defaults 3000 / development |
| `SEED_OFFICER_EMAIL/PASSWORD`, `SEED_PROCESSOR_EMAIL/PASSWORD` | optional dev-seed defaults |
| `AI_SERVICE_URL`, `OLLAMA_BASE_URL`, `UPLOAD_DIR`, `PROCESSED_DIR` | retained from Phase 1 (unused in Phase 2 runtime; needed by later phases) |

Startup fails fast with a clear field list if required configuration is missing.

## 13. Deviations from the approved design (all reported, none silent)
1. **ChecklistItem `createdAt`/`updatedAt` added** — the ERD does not list them, but the OpenAPI `ChecklistItem` response schema *requires* both. Smallest correction to satisfy the contract; no behavioural impact. *(ERD↔OpenAPI gap — flagged for ERD annotation.)*
2. **`INTERNAL_ERROR` used for unexpected 500s** — the approved `ApiError.error.code` enum contains no generic server-error value. Used for 500 responses and flagged: smallest proposed correction is adding `INTERNAL_ERROR` to the enum. Approval requested.
3. **`/api/health` response changed** from the Phase 1 scaffold (which probed AI service + Ollama) to the contract shape `{status, timestamp}` — the contract states "Basic API liveness only; does not claim database or AI-service health." Phase 1's `verify_env.mjs` and `scripts/verify-all.ps1` updated accordingly.
4. **Error envelope changed** from Phase 1's flat `{code, message}` to the contract's nested `{error:{...}}`.
5. **`Applicant.userId` uses `onDelete: Cascade`** — referential-action choice so a user deletion removes its profile; all other relations keep Prisma defaults (Restrict). Not specified in the ERD; flagged for confirmation.
6. **Enumerated fields as Prisma enums** (stored TEXT) instead of bare strings — value sets come from the OpenAPI contract; no data-shape change.
7. **`Application.applicantId` references `User`** (not `Applicant`) — per the ERD `owns` relationship; `ApplicationSummary.applicantName` maps to the User name. Consistent with the contract.

## 14. Tests executed and actual results
`npm test` (vitest + supertest against the real app; dedicated `prisma/test.db`; synthetic data only):
- **db.test.js** — Prisma connect/query ✓; user persist/retrieve/delete ✓; all 9 ERD tables exist ✓
- **auth.test.js** — valid register 201 + no password data ✓; optional profile persisted ✓; invalid input 400 + field details ✓; unknown field rejected (strict) ✓; duplicate 409 ✓; bcrypt hash stored ($2…) ✓; role cannot be granted via registration ✓; login ok ✓; wrong password 401 ✓; unknown email identical 401 ✓; malformed login 400 ✓; JWT 8h expiry ✓; /me identity ✓; /me missing token 401 ✓; /me invalid token 401 ✓; health contract shape ✓; unknown route 404 envelope ✓
- **middleware.test.js** — missing token 401 ✓; non-Bearer scheme 401 ✓; bad signature 401 ✓; expired token 401 ✓; valid token identity ✓; allowed role passes ✓; disallowed role 403 ✓; body/query role ignored (403) ✓; end-to-end role cannot be self-granted ✓

**Result: 3 files, 29/29 tests passed** (10.6 s). No failures.

## 15. Commands used to run and verify
```powershell
cd backend
npx prisma migrate dev --name init_backend_foundation   # migration + generate
npm run db:seed                                          # 5 stages + staff accounts
npm test                                                 # 29/29 passed
npm run start                                            # live API verification
# live checks (PowerShell): register → login → bad-password 401 → duplicate 409
#                           → /me with token → /me without token 401 → unknown route 404
powershell -ExecutionPolicy Bypass -File ..\scripts\verify-all.ps1   # full suite: 0 failing steps
```
Live-verified: seeded OFFICER and PROCESSOR logins return the correct roles; `/api/auth/me` reflects token claims.

## 16. Known limitations
- No rate limiting/lockout on auth endpoints (not in the approved Phase 2 design)
- Role claims live for the 8h token lifetime; a role change takes effect at next login (accepted for MVP scope)
- `Application` BigInt paise values must be mapped to JSON numbers in Phase 3 response mappers (JS BigInt is not JSON-serialisable)
- `Document.validationStatus` is nullable at creation (document row exists before validation completes, per LLD 1); API responses only occur post-validation

## 17. Deliberately deferred to Phase 3+
- All business endpoints (applications, submissions, stage transitions, uploads, officer review, copilot, notifications)
- Multer integration, PDF signature/size checks, AI-service proxying
- Demo applicant/application seed data
- Authorization wiring for business routes (middleware itself is done and tested)

## 18. Phase 2 review status
**Ready for review.** The foundation follows the approved ERD, HLD/LLDs and OpenAPI contract; all deviations are listed in §13 for approval; tests and live verification all pass.
