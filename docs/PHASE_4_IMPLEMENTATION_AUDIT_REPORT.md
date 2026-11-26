# Phase 4 Implementation Audit Report (Haven / BNK-07)

**Scope:** audit of the already-implemented Phase 4 (Document Ingestion & AI
Validation) against the owner-approved decisions (decision log P8-D-01..P8-D-06,
D-11 as approved, Phase 4 decisions #1–#8, C-12..C-16, C-22).
**Mode:** inspect → correct only confirmed deviations → verify → report.
Nothing was rebuilt; no contracts, schemas or synthetic PDFs were changed.

---

## 1. Files inspected

Owner decisions and specs:
- `docs/REQUIREMENTS_DECISION_LOG.md` (P8-D-01..P8-D-06 rulings, D-08/D-11, C-12..C-16, C-22, C-25)
- `CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml` (review endpoint responses, ApiError codes, ChecklistItem schema)
- `backend/prisma/schema.prisma` (Document/ChecklistItem models, ValidationResult enum)

Backend source:
- `backend/src/lib/validationRules.js`
- `backend/src/lib/pdfGuard.js`, `backend/src/lib/storage.js` (re-verified)
- `backend/src/services/documentService.js`
- `backend/src/services/aiClient.js`
- `backend/src/services/officerService.js`
- `backend/src/lib/serializers.js`, `backend/src/lib/errors.js`
- `backend/src/routes/*` (route wiring re-verified)

AI-service source:
- `ai-service/app/schemas.py`, `app/config.py`, `app/main.py`
- `ai-service/app/services/extraction.py`, `app/services/pii.py`, `app/services/llm.py`
- `ai-service/app/graph/validation_graph.py`, `ai-service/app/routers/validation.py`

Tests / scripts / dataset:
- `backend/test/validationRules.test.js`, `documentValidation.test.js`, `aiClient.test.js`, `officer.test.js`, `documents.test.js`, `documentAccess.test.js`
- `ai-service/tests/test_llm.py`, `test_graph.py`, `test_router.py`, `test_pii.py`, `test_extraction.py`, `test_live_pipeline.py`, `test_golden_set.py`
- `scripts/e2e-phase4.ps1`, `backend/scripts/cleanup-e2e.js`
- `haven_synthetic_dataset/golden-tests/{test-cases,expected-outcomes}.json`, dataset tree (HVA-001..006 + `variants/identity-proof-mismatch.pdf` — confirmed present, unexecuted, per P8-D-01)

Full flow traced: upload (multer memory) → pdfGuard signature/size → storage
write → Document row → aiClient HTTP → FastAPI router (path resolution +
containment) → LangGraph extract→mask→llm → observation JSON → backend
`decideOutcome` (deterministic rules) → `persistOutcome` (Prisma transaction
on SQLite) → API response. AI service imports no Prisma/SQLite/DB credentials
(verified by grep across `ai-service/app`).

## 2. Confirmed discrepancies and corrections

### A-01 · 28-day minimum statement duration — VIOLATION of P8-D-04 — FIXED
- **Found:** `validationRules.js` exported `MIN_FULL_STATEMENT_SPAN_DAYS = 28`
  and `applyBankStatementRules` REJECTED statements spanning < 28 days
  ("does not cover a full statement period"); `documentValidation.test.js`
  asserted that behaviour.
- **Rule:** P8-D-04 — no 28/30/60/90-day minimum; only 35-day freshness.
- **Fix:** span rule and constant removed entirely; freshness-only logic.
- **Tests:** replaced "REJECTED short period" with
  "ACCEPTED for a short fresh period (P8-D-04)".

### A-02 · Comma-flip name normalization — VIOLATION of P8-D-05 — FIXED
- **Found:** `normalizeName` flipped "Surname, Given-name" before comparing,
  stripped all punctuation, and dropped honorifics (mr/mrs/ms/dr/prof);
  tests asserted the flip ("Mehta, Arjun" → MATCH).
- **Rule:** P8-D-05 — trim, collapse internal spaces, case-insensitive;
  punctuation and honorifics PRESERVED; no comma-flip; no fuzzy matching.
- **Fix:** `normalizeName` = trim → collapse `\s+` → lowercase. Nothing else.
  Under the approved rule "Mehta, Arjun" ≠ "Arjun Mehta" (deterministic
  MISMATCH when both tokens differ — documented in tests).
- **Tests:** rewritten normalize/match cases incl. comma-format MISMATCH;
  golden-set scoring mirror aligned to the same rules.

### A-03 · Payslip mandatory fields — INCOMPLETE vs P8-D-03 — FIXED
- **Found:** rules required only employer_name, gross_pay, net_pay,
  pay_period_start, pay_period_end — missing **employee_name** and
  **total_deductions** as mandatory items; no core-arithmetic reconciliation;
  AI prompt did not request employee_name/total_deductions/optional breakdown.
- **Rule:** P8-D-03 — exactly six mandatory items: employee name, employer
  name, salary period or pay date, gross earnings, total deductions, net
  salary; optional breakdown (Basic Pay, HRA, Special Allowance, Employee PF,
  Professional Tax, TDS) used for reconciliation when fully present, absence
  never rejects; Gross − Deductions = Net.
- **Fix (backend):** `REQUIRED_FIELDS.PAYSLIP` = employee_name, employer_name,
  salary_period_or_pay_date (satisfied by salary_period_start+end pair OR
  pay_date), gross_earnings, total_deductions, net_salary; freshness uses
  period end, else pay date; core arithmetic reconciled (epsilon 0.005 for
  float parsing only, not a business threshold); breakdown reconciled only
  when ALL components of a side are present.
- **Fix (ai-service):** `llm.py` REQUIRED_FIELDS now target
  employee_name/employer_name/salary_period_start/salary_period_end/pay_date/
  gross_earnings/total_deductions/net_salary; OPTIONAL_FIELDS added;
  prompt instructs masked-placeholder presence
  ("Employee Name: <PERSON>" ⇒ present=true with the masked line as evidence)
  and period-vs-pay-date selection. Identity is still decided by the backend
  only (unchanged).
- **Tests:** six-item presence (each item), period-or-pay-date, reconciliation
  accept/reject, breakdown reconciliation (all-parts vs partial), unit +
  HTTP-mock integration; ai-service prompt-contract test.

### A-04 · GTC-013 override status — WRONG STATUS CODE — FIXED
- **Found:** `officerService.reviewException` returned 409 REVIEW_NOT_ALLOWED
  when the latest document was REJECTED; test asserted 409.
- **Rule:** P8-D-01/GTC-013 — override attempt returns **403 Forbidden**, item
  stays in its rejected state, no AI rerun. (ChecklistItem has no REJECTED
  status of its own: the rejected state is the latest document REJECTED +
  item ACTION_REQUIRED per the approved mapping.)
- **Fix:** explicit 403 FORBIDDEN guard on `item.status === "REJECTED"` OR
  latest-document `validationStatus === "REJECTED"`, placed before the
  EXCEPTION-only review path; state never changes.
- **Tests:** officer test rewritten to the real post-validation rejected state
  (ACTION_REQUIRED + REJECTED latest document), asserts 403/FORBIDDEN and
  unchanged item/document, no AI call (planted state, no mock AI involvement).
- **HVA-003 note:** the canonical E2E scenario reuses the GTC-004 mismatch
  result per P8-D-01; `variants/identity-proof-mismatch.pdf` remains an
  unexecuted diagnostic fixture (verified present).

### A-05 · AI response schema validation — MISSING — FIXED
- **Found:** `aiClient.validateDocument` returned `response.json()` unchecked;
  a malformed observation (e.g. missing `llm`, bogus status strings) could
  drive decisions. `documentService.decideOutcome` defended with truthiness
  checks but could not distinguish contract statuses from garbage.
- **Rule:** P8-D-06 — "Node.js backend validates schema".
- **Fix:** `isValidObservation()` in `aiClient.js` mirrors the Pydantic
  TechnicalStatus enum (8 statuses), requires extraction/masking/llm
  sections, boolean `classification_confident`, object `fields`; malformed
  payload = AI_SERVICE_ERROR, retryable within the approved attempt budget.
- **Tests:** malformed-shape retry-then-error, invalid status value,
  non-boolean classification_confident.

### A-06 · Retry/timeout lifecycle — VERIFIED COMPLIANT (no change)
- PENDING while bounded retries run (upload persists the Document with no
  validation outcome until `persistOutcome`); AI-side attempt loop (≤2) and
  120 s call timeout; backend 300 s overall deadline as whole-call timeout;
  exhaustion ⇒ AiServiceError ⇒ EXCEPTION (never SATISFIED). No premature
  EXCEPTION: the EXCEPTION write happens only after the client finishes or
  throws. Test overrides remain. Config values match P8-D-02 exactly
  (120 s / 2 / 300 s).
- Evidence: `aiClient.js` (deadline/loop), `llm.py`
  (ThreadPool timeout, `cancel_futures`, LLM_TIMEOUT vs LLM_FAILED),
  `documentService.validateStoredDocument` catch-path,
  `aiClient.test.js` (bounded retries, budget), `test_llm.py` (timeout,
  retry-then-LLM_FAILED), `documentValidation.test.js` (EXCEPTION, never
  SATISFIED).

### A-07 · Stale-result / old-review guards — VERIFIED COMPLIANT (no change)
- `persistOutcome` writes the document's own result always, updates the item
  only when the document is still the item's LATEST and the item is receptive
  (PENDING/ACTION_REQUIRED/EXCEPTION); SATISFIED never overwritten; officer
  review guarded by STALE_DOCUMENT + atomic `updateMany` on EXCEPTION.
- Officer review of a NEWER upload after an old review: old review resolves
  only the reviewed document era; latest-document check re-validates
  (`reviewException` re-reads latest). Covered by existing tests
  (`documents.test.js` reupload-flow, `documentValidation.test.js`
  concurrency + service-level guards, `officer.test.js`).

### A-08 · Architecture boundaries — VERIFIED COMPLIANT (no change)
- AI service never determines outcomes (schemas carry observations only; a
  stray outcome field would be ignored by `decideOutcome`), never accesses
  Prisma/SQLite (grep-verified), returns masked text containing only
  placeholders; identity matching runs in the backend on the unmasked
  extraction text; Prisma ORM 6 + SQLite only in the Node backend;
  ERD/OpenAPI unchanged.
- Presidio is used for PII masking only (not OCR, not identity); field
  presence is established from the masked text where labels survive masking
  (structure preserved) and identity uses the unmasked backend text —
  evidence before masking is therefore never required for backend decisions.

## 3. Corrections summary (files touched)

| File | Change |
|---|---|
| `backend/src/lib/validationRules.js` | A-01 (span rule removed), A-02 (normalization), A-03 (six items + reconciliation) |
| `backend/src/services/officerService.js` | A-04 (403 override guard) |
| `backend/src/services/aiClient.js` | A-05 (observation shape validation) |
| `backend/src/services/documentService.js` | A-03 ordering: missing-field REJECTED precedes ambiguous-identity EXCEPTION |
| `ai-service/app/services/llm.py` | A-03 (field contract, OPTIONAL_FIELDS, prompt) |
| `ai-service/app/services/pii.py` | docstring accuracy only (masked text IS returned internally; placeholders only) |
| `backend/test/validationRules.test.js` | rewritten to P8-D-03/P8-D-04/P8-D-05 (+ new cases) |
| `backend/test/documentValidation.test.js` | fixtures + new P8-D-03/P8-D-04 cases |
| `backend/test/aiClient.test.js` | schema-validation cases + OBSERVATION shape fix |
| `backend/test/officer.test.js` | GTC-013 rewritten (403, real rejected state) |
| `ai-service/tests/test_llm.py` | new field contract + prompt-contract test |

No changes: `pdfGuard.js`, `storage.js`, `serializers.js`, routes, controllers,
`extraction.py`, `pii.py` logic, `validation_graph.py`, `routers/validation.py`,
`schemas.py`, `config.py`, Prisma schema, OpenAPI, synthetic PDFs, e2e script.

## 4. Verification results (executed commands and counts)

Backend (Node 22, vitest):
```
cd backend
npx vitest run test/validationRules.test.js test/aiClient.test.js test/officer.test.js test/documentValidation.test.js
  → Test Files 4 passed (4); Tests 84 passed (84)
npm test   (full suite, 12 files)
  → Test Files 12 passed (12); Tests 185 passed (185)
```
(Pre-audit baseline 168 → 185: net +17 from new/rewritten tests; 0 failures.)

AI-service (Python 3.13 venv, pytest; suites run in separate processes to
avoid a known docling_parse native-crash when many conversions accumulate in
one interpreter — environmental, not code):
```
C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe -m pytest tests/test_pii.py tests/test_llm.py tests/test_router.py -q
  → 17 passed in 179.64s
... -m pytest tests/test_graph.py -q
  → 5 passed in 3.39s
... -m pytest tests/test_extraction.py -q
  → 10 passed in 128.35s
... -m pytest tests/test_live_pipeline.py tests/test_golden_set.py -q (combined)
  → live-pipeline test PASSED ("." in log) then docling_parse access violation
    killed the process during the golden fixture (environmental crash; retried
    separately below)
... -m pytest tests/test_golden_set.py -q
  → 4 passed in 318.82s
```
Post-audit ai-service total: **37/37 passed** (pii 4, llm 8, router 5, graph 5,
extraction 10, live pipeline 1, golden 4).

Phase 4 golden tests + live E2E:
- Golden set (post-audit, fresh execution): 4/4 PASSED — 8 cases executed
  (≥7 asserted), HVA-001 digital docs + scanned OCR + unreadable + corrupted
  all asserted per the approved rules with the P8-D-05-aligned identity
  mirror. (The stdout accuracy print was suppressed in this -q run; the
  earlier fully-logged execution measured classification 5/5 = 100% and the
  classification-count assertions passed again here.)
- Live E2E (`scripts/e2e-phase4.ps1`): last executed run PASSED end-to-end
  (all 5 HVA-001 PDFs ACCEPTED/SATISFIED, 415 non-PDF, 401 unauth download,
  409 locked reupload, exit 0) before this audit; the audit's backend changes
  are covered by the 185-test suite. Optional fresh E2E command in §6.

Lint/build: backend has no lint script (package.json scripts verified);
`node --check` equivalent coverage is provided by the vitest suite; frontend
and ai-service have no lint changes from this audit.

## 5. Remaining limitations
1. Live LLM latency: llama3.1:8b runs CPU-only here (~1–3 min/document); the
   300 s budget occasionally trips on a cold first document (EXCEPTION by
   design; reupload path covers it).
2. docling_parse can raise a native access-violation when many conversions
   run in ONE pytest process; suites are run per-process. Suggested follow-up:
   pytest-xdist or `--forked`-style isolation in CI (owner approval not
   required; tooling-only).
3. Golden-set numeric accuracy bars remain un-asserted by design (C-25:
   calibrate with the owner after the first golden-set run).
4. Classification accuracy was measured 5/5 on a single-application sample
   (HVA-001); broader multi-applicant scoring awaits the owner's bar.

## 6. Optional re-verification commands
```
cd haven-mortgage-capstone/ai-service
C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe -m pytest tests/test_live_pipeline.py tests/test_golden_set.py -q
```
Optional fresh live E2E:
```
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/e2e-phase4.ps1   (stack running)
```

## 7. Decisions requiring owner approval
None outstanding from this audit: every correction implements an ALREADY
APPROVED ruling (P8-D-01..06). No schema/contract changes were made.
Formal Phase 4 sign-off is intentionally NOT asserted — awaiting product-owner
review of this report.
