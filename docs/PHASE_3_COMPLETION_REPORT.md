# Phase 3 Completion Report - Core Application Workflow (Haven / BNK-07)

## 1. Summary
Phase 3 implements the backend core workflow end to end against the approved
OpenAPI contract (`CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml`):
- Applicant: create application, list own applications, view own detail,
  submit (atomic DRAFT -> DOCUMENT_COLLECTION with 5 mandatory checklist items,
  officer auto-assignment), view stage history.
- Mortgage officer: list assigned applications, view assigned detail with
  `documents[]`, resolve an EXCEPTION checklist item (audit fields, atomic
  guard, latest-document check, no stage change).
- Processing team: list ACTIVE applications, view processing detail, perform
  validated stage transitions (atomic; writes StageHistory + unread applicant
  notification in one transaction; refused transitions change nothing).
- Notifications: applicant list own notifications, mark own notification read.

All 95 backend tests pass (29 Phase 2 regression + 64 Phase 3 + 2 review-closure
tests), the live E2E script passes against the dev server, and
`scripts/verify-all.ps1` reports **0 failing step(s)** (Python env 12/12,
Node env 6/6, frontend build OK, service boot OK).

All Phase 3 deviations (D-01..D-06) were reviewed and closed by the project
owner on 2026-11-03 — see section 9 and section 16.

## 2. Design documents inspected before implementation
- `CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml` — all Phase 3 paths and schemas
  (Application, ApplicationSummary, ApplicationDetail, OfficerApplicationDetail,
  ChecklistItem, Document, StageHistory, StageTransitionResponse, Notification,
  OfficerReviewRequest, To* transition variants, ApplicationList, pagination
  parameters).
- `CAP-DOCS/SYSTEM DESIGN/LLD 2 - Mortgage Officer Workflow.svg`,
  `LLD 3 - Processing Team Workflow.svg` — review and transition rules.
- `backend/prisma/schema.prisma` — verified relation names, FK behaviours and
  field names; **no schema or migration changes were needed for Phase 3**.

## 3. Files created
Backend source:
- `backend/src/repositories/stageRepository.js` — stage lookup by name.
- `backend/src/repositories/applicationRepository.js` — list/detail queries
  (include checklist items to avoid N+1), latest-document-per-item map,
  documents listing, stage-history listing, officer pick for assignment.
- `backend/src/repositories/notificationRepository.js` — stage-change
  notification creation, recipient listing, mark-read.
- `backend/src/services/applicationService.js` — applicant workflow incl.
  the 5-step submission transaction.
- `backend/src/services/officerService.js` — officer workflow incl. the
  atomic EXCEPTION review.
- `backend/src/services/processorService.js` — processor workflow incl. the
  TRANSITION_RULES map and atomic stage transition.
- `backend/src/services/notificationService.js` — applicant notification
  management (IDOR-safe).
- `backend/src/controllers/applicationController.js`,
  `officerController.js`, `processorController.js`, `notificationController.js`.
- `backend/src/routes/applicationRoutes.js`, `officerRoutes.js`,
  `processorRoutes.js`, `notificationRoutes.js` — each mounts
  `authenticate` + `requireRoles(...)`.

Backend test infrastructure and suites:
- `backend/test/helpers.js` (extended) — `resetApplications`, `resetAll`,
  `ensureStages`, `createTestUser`, `VALID_APPLICATION` fixture.
- `backend/test/applications.test.js` (23 tests),
- `backend/test/stageTransitions.test.js` (16 tests),
- `backend/test/officer.test.js` (16 tests),
- `backend/test/notifications.test.js` (9 tests).

Scripts:
- `scripts/e2e-phase3.ps1` — repeatable live E2E (register -> create ->
  submit -> premature transition 409 -> DB-assisted SATISFIED -> transitions
  to VALUATION_BOOKED / READY_FOR_BANK_ASSESSMENT -> officer views ->
  notifications list + mark-read).
- `backend/scripts/cleanup-e2e.js` — removes E2E rows from the dev database.

## 4. Files modified (and why)
- `backend/src/routes/index.js` — mounts `/applications`, `/officer`,
  `/processor`, `/notifications` next to `/auth` and `/health`.
- `backend/src/validators/validate.js` — Express 5 re-parses `req.query` on
  every access (getter-only), so parsed query data is stashed into
  `req.validatedQuery` instead of assigned back (body/params still assigned).
- `backend/src/validators/applicationSchemas.js` (Phase 3 file, was created
  during Phase 3 prep) — create/pagination/id-param/transition
  (discriminated union)/officer-review/notification-mark-read schemas.
- `backend/src/lib/serializers.js`, `checklistDefinitions.js` (Phase 3 prep
  files) — serializers for all contract shapes; checklist definitions with
  the five mandatory items and stage/notification copy.
- `backend/vitest.config.mjs` — migrated to Vitest 4 syntax and set
  `fileParallelism: false` (files share one SQLite test database; parallel
  files corrupted each other's fixtures).

## 5. Submission transaction (contract-required, one atomic transaction)
On `POST /api/applications/:id/submit`:
1. Owner + DRAFT checks;
2. atomic `updateMany({ where: { id, status: "DRAFT" } })` guard (only the
   first submission wins under concurrency);
3. StageHistory `null -> APPLICATION_SUBMITTED` (changedBy = applicant);
4. StageHistory `APPLICATION_SUBMITTED -> DOCUMENT_COLLECTION`;
5. create the 5 mandatory PENDING checklist items (PAYSLIP, BANK_STATEMENT,
   IDENTITY_PROOF, ADDRESS_PROOF, PURCHASE_AGREEMENT);
6. officer auto-assignment (owner-approved, P3-D-01 — see section 9).

**Clarification of the two StageHistory events (per owner request):** the
contract's five-stage model has no DRAFT stage — submission itself is the
entry into the recorded workflow. The backend therefore records two real
transitions that both happen inside the single submission transaction:
- Event 1: `null -> APPLICATION_SUBMITTED` — "the applicant has successfully
  submitted the application" (LLD copy), the formal act of submission;
- Event 2: `APPLICATION_SUBMITTED -> DOCUMENT_COLLECTION` — the automatic
  `1 + 2` stage entry required by the approved five-stage model (LLD 3 /
  decision D-03 of the requirements log): an application that has just been
  submitted immediately enters document collection, where the applicant
  uploads against the five mandatory checklist items.
Both events carry `changedBy = applicantId`. No other stage entry emits two
events; processor transitions always produce exactly one.

## 6. Stage transition rules (contract: PROCESSOR only, one at a time)
| target | from | precondition | effect |
|---|---|---|---|
| DOCUMENT_VERIFICATION | DOCUMENT_COLLECTION | all mandatory items SATISFIED | 409 `MANDATORY_ITEMS_OUTSTANDING` otherwise |
| VALUATION_BOOKED | DOCUMENT_VERIFICATION | valuationDate required | stores Application.valuationDate |
| READY_FOR_BANK_ASSESSMENT | VALUATION_BOOKED | valuationDate required | REPLACES valuationDate (completion date) |

- Refused transitions (`STAGE_TRANSITION_NOT_ALLOWED`, wrong stage, DRAFT,
  missing preconditions) make NO changes.
- DOCUMENT_COLLECTION cannot be requested (entered automatically at submit).
- READY_FOR_BANK_ASSESSMENT is "ready for the bank's assessment", never an
  approval (status stays ACTIVE).
- Success = one transaction: application update + StageHistory row + unread
  STAGE_CHANGED notification for the applicant.
- Response is the full `StageTransitionResponse`
  (application + stageHistory + notification).

## 7. Officer review rules (contract: assigned officer only)
- Item must be EXCEPTION (`409 REVIEW_NOT_ALLOWED` otherwise).
- `documentId` must be the item's latest document AND that document's
  validation status must be EXCEPTION; a newer re-upload yields
  `409 STALE_DOCUMENT`.
- A clear AI REJECTED result can never be resolved (the review endpoint only
  reads EXCEPTION items); decision is SATISFIED or ACTION_REQUIRED with a
  mandatory reason.
- Audit fields written atomically with an
  `updateMany({ where: { id, status: "EXCEPTION" } })` guard.
- A decision never advances the application stage.

## 8. Access control summary (server-side, IDOR-safe)
- Applicant endpoints: role APPLICANT + ownership checks in the service.
- Officer endpoints: role OFFICER + `assignedOfficerId === user.id`.
- Processor endpoints: role PROCESSOR.
- Stage history: owning applicant | assigned officer | any processor.
- Notifications: APPLICANT role + `recipientUserId === user.id`.

## 9. Deviations from the approved design — CLOSED by owner (2026-11-03)
All items below were working defaults flagged for confirmation during the
Phase 3 build; the owner reviewed them and the final rulings are recorded.
The authoritative decision entries live in `docs/REQUIREMENTS_DECISION_LOG.md`
(section "Phase 3 review closure", IDs P3-D-01..P3-D-06 to avoid clashing
with that log's own D-01..D-15 numbering).

- **D-01 (gap M-04): officer assignment mechanism — APPROVED** as
  least-loaded eligible officer at submission, subject to safe failure and
  concurrency handling. Implemented behaviour (verified by tests):
  - eligibility = `role === "OFFICER"` — the User model has NO active/
    eligibility flag; adding one would be an ERD change and is out of this
    phase's scope (flagged for a future phase if the owner wants it);
  - no eligible officer → submission FAILS SAFELY: the transaction rolls
    back completely, the application stays a retryable DRAFT with zero
    checklist items and zero history rows (409 CONFLICT "No officer is
    available to review applications") — no partially submitted state;
  - concurrency: a repeat submission of the same application loses the
    atomic `updateMany({ id, status: "DRAFT" })` guard and rolls back with
    409 (tested with simultaneous submissions: exactly one 200, one 409,
    final state ACTIVE with 2 history events, 5 items, 1 assignment).
    Two simultaneous submissions of DIFFERENT applications each commit
    fully; under exact simultaneity both may pick the same least-loaded
    officer (assignment fairness may degrade for that instant;
    transactional consistency never does — documented, no architecture
    change made per the review instruction).
- **D-02: checklist item description copy — ACCEPTED** as written in
  `backend/src/lib/checklistDefinitions.js`.
- **D-03: notification title/message copy — ACCEPTED** as written in
  `backend/src/lib/checklistDefinitions.js`.
- **D-04: `INTERNAL_ERROR` 500 code — APPROVED AND ADDED** to the OpenAPI
  ApiError code enum (`CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml`); the error
  envelope shape is unchanged.
- **D-05: newest-first StageHistory ordering — ACCEPTED** (orderBy
  `changedAt desc`, then `newStage.sequenceOrder desc`).
- **D-06: idempotent test-DB stage seeding — ACCEPTED**
  (`ensureStages()` in `backend/test/helpers.js`, mirroring
  `scripts/seed.js`, which owns the canonical dev seed).

## 10. Tests executed and actual results
- `npm test` (vitest): **93 passed (93)** —
  29 Phase 2 regression + 23 applications + 16 stageTransitions +
  16 officer + 9 notifications. Coverage highlights: IDOR (403) for
  cross-applicant access, double submit (409), premature transition
  (409 MANDATORY_ITEMS_OUTSTANDING), skip-ahead refusal,
  DRAFT/unknown-application 404/409 paths, review of non-EXCEPTION item,
  STALE_DOCUMENT on re-upload, REJECTED-not-overridable, mark-read of
  another user's notification (403), validation errors (400) everywhere the
  contract requires them.
- Live E2E (`scripts/e2e-phase3.ps1` against the running dev server): all
  steps PASS (register 201 -> create 201 -> submit 200 -> history 200 -> 401
  unauthenticated -> premature transition 409 -> transitions 200 x3 ->
  officer list/detail 200 -> notifications 200 -> mark-read 200).
- `scripts/verify-all.ps1`: **0 failing step(s)** (Python AI env 12/12,
  Node backend env 6/6, frontend production build OK, service boot +
  connectivity OK). E2E rows were cleaned from the dev database afterwards
  (`backend/scripts/cleanup-e2e.js`).

## 11. Environment facts discovered while building
- Express 5 exposes `req.query` as a getter that re-parses the URL on every
  access — middleware cannot mutate it; parsed data is carried on
  `req.validatedQuery`.
- Vitest 4 removed `poolOptions` (Phase 2's `singleFork` was silently
  ignored); `fileParallelism: false` is the new sequential mode.
- PowerShell 5.1 `ConvertFrom-Json` maps an empty JSON array to `$null`, and
  inline `curl` JSON bodies lose their quotes — the E2E script uses temp-file
  bodies and property-existence checks to avoid both pitfalls.

## 12. Commands used to run and verify
```
cd backend && npm test
powershell -ExecutionPolicy Bypass -File scripts\e2e-phase3.ps1   # with backend running
node backend/scripts/cleanup-e2e.js                                # dev DB cleanup
powershell -ExecutionPolicy Bypass -File scripts\verify-all.ps1
```

## 13. Known limitations
- Document upload/validation (multer, AI service, checklist status updates)
  is Phase 4; the E2E and officer tests satisfy items directly through
  Prisma as documented assisted setup.
- The copilot endpoints (Phase 5/6 scope) are not mounted yet.
- No lint/typecheck scripts exist in `backend/package.json` (none provided
  by the scaffold); `npm test` + `verify-all.ps1` are the verification gates.

## 14. Deliberately deferred to Phase 4+
- Upload endpoint `POST /api/applications/:id/checklist-items/:id/documents`
  (10 MB PDF + signature check, AI validation pipeline, EXCEPTION fallback).
- `GET /api/applications/:id/documents`, `GET /api/documents/:id/file`.
- Frontend work and AI service endpoints.

## 15. Phase 3 review status
Implemented strictly from the approved contract and LLDs; all deviations were
reported during the build and are now CLOSED by the owner's Phase 3 review
(2026-11-03) — see section 9, section 16 and the decision log.

## 16. Phase 3 review closure (2026-11-03) — targeted checks and changes
Scope-limited review; no redesign, no Phase 4 work.

1. **Officer auto-assignment (P3-D-01)** — inspected
   `applicationRepository.pickOfficer` + `applicationService.submit`.
   - Eligibility: the User model has no active/eligibility field, so
     eligibility is `role === "OFFICER"` (documented; an eligibility flag
     would be an ERD change — deferred).
   - Safe failure: submission now fails closed when no officer exists —
     full transaction rollback, application stays a retryable DRAFT,
     409 CONFLICT (was: proceeded unassigned).
   - Concurrency: same-application double submit guarded by the atomic
     `updateMany({ id, status: "DRAFT" })`; distinct simultaneous
     submissions commit fully (assignment fairness may momentarily degrade;
     consistency is unaffected — documented above).
   - Targeted tests added: `keeps concurrent submissions of the same
     application consistent` and `rolls back fully and keeps the application
     a retryable DRAFT when no officer exists` (applications.test.js).
2. **Contract error code (P3-D-04)** — `INTERNAL_ERROR` added to the ApiError
   code enum in `CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml`; envelope and all
   other schemas unchanged; `backend/src/lib/errors.js` comment updated.
3. **Documentation** — owner decisions recorded in
   `docs/REQUIREMENTS_DECISION_LOG.md` (P3-D-01..P3-D-06); the two
   submission StageHistory events clarified in section 5 above.
4. **Verification results** (exact):
   - `npm test` (backend): **Test Files 7 passed (7) / Tests 95 passed (95)**
     — 29 Phase 2 regression + 66 Phase 3 (incl. 2 review-closure tests).
   - Live E2E `scripts/e2e-phase3.ps1`: all 16 steps PASS
     (register 201 → create 201 → submit 200 → stage history 200/401 →
     premature transition 409 MANDATORY_ITEMS_OUTSTANDING → DB-assisted
     SATISFIED → transitions 200 x3 → officer list/detail 200 →
     notifications 200 → mark-read 200).
   - `scripts/verify-all.ps1`: **VERIFY-ALL DONE: 0 failing step(s)**
     (Python AI env 12/12 checks passed; Node backend env 6/6 checks
     passed; frontend production build OK; service boot + connectivity OK
     for ai-service and backend).
   - Unresolved issues: none. E2E rows cleaned from the dev DB afterwards
     (`backend/scripts/cleanup-e2e.js`: 5 applications, 5 users).
