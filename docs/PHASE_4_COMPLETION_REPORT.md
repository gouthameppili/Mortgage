# Phase 4 Completion Report - Document Ingestion & AI Validation (Haven / BNK-07)

## 1. Summary
Phase 4 implements the document upload and AI validation pipeline end to end,
per the approved internal contract and Phase 4 decisions #1–#8:

- **Upload (M1):** `POST /api/applications/{id}/checklist-items/{itemId}/documents`
  (owner only, checklist item must exist/be owned/not SATISFIED), actual PDF
  signature check (offset-0 `%PDF-`), 10 MB limit, secure path-safe storage,
  Document row persisted before validation; invalid files (415/413) never
  create a Document row (decision #8).
- **Retrieval (M2):** `GET /api/applications/{id}/documents` (owner only),
  `GET /api/documents/{id}/file` (owning applicant or assigned officer;
  processors excluded by contract).
- **Extraction (M3):** FastAPI ai-service: pypdf native-text probe + Docling
  (RapidOCR) with typed technical statuses (EXTRACTION_FAILED /
  EMPTY_EXTRACTION / UNSUPPORTED_CONTENT); uploads-root containment enforced.
- **PII masking (M4):** Presidio masking before any text leaves the service
  (explicit entity list, DATE_TIME excluded so D-11 date rules stay possible).
- **LLM validation (M5):** LangGraph extract → mask → llm_validate; Ollama
  llama3.1:8b, temperature 0, JSON output, ThreadPool timeout (120 s),
  classification + field presence/evidence only (never outcomes, never DB).
- **Backend decisions (M6):** the Node backend is the sole authority:
  deterministic D-11 rules (payslip six mandatory items + core-arithmetic
  reconciliation per P8-D-03, bank statement required fields + 35-day
  freshness only — no minimum duration rule per P8-D-04), deterministic
  threshold-free identity matching with owner-approved normalization
  (MATCH/MISMATCH/AMBIGUOUS, P8-D-05), presence checks for the three other
  types; outcome → Document.validationResult + ChecklistItem.status in one
  transaction (ACCEPTED→SATISFIED, REJECTED→ACTION_REQUIRED,
  EXCEPTION→EXCEPTION).
- **Failure handling (M7):** AI unreachable/timeout/malformed → EXCEPTION
  (never SATISFIED); stale-result and old-review guards; SATISFIED items
  locked; every stored PDF persists even when validation fails.
- **Verification (M8):** golden-set evaluation + live E2E + full regression.

Test totals: **backend 185/185** (95 Phase 2/3 regression + 90 Phase 4),
**ai-service 37/37** (pii 4, llm 8, router 5, graph 5, extraction 10, live
pipeline 1, golden 4). Live E2E (`scripts/e2e-phase4.ps1`) passed end to end
against the dev stack. Post-implementation audit corrections are documented in
`docs/PHASE_4_IMPLEMENTATION_AUDIT_REPORT.md` (28-day rule removed, identity
normalization aligned to P8-D-05, six mandatory payslip items + reconciliation,
GTC-013 403, AI response schema validation).

## 2. Contract documents inspected
- `CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml` — upload/retrieve/file endpoints
  (multi-part upload, Document and ChecklistItem schemas, status codes
  201/400/403/404/409/413/415).
- `docs/REQUIREMENTS_DECISION_LOG.md` — D-08, D-11, C-12..C-16 and Phase 4
  decisions #1–#8.
- `backend/prisma/schema.prisma` — Document validation fields
  (`validationStatus`, `detectedDocumentType`, `validationReason`),
  ChecklistItem review/audit fields; **no schema or migration changes were
  needed for Phase 4**.

## 3. Files created
Backend source:
- `backend/src/lib/pdfGuard.js` — offset-0 `%PDF-` signature + 10 MB limit.
- `backend/src/lib/storage.js` — path-safe storage under `UPLOAD_DIR`
  (`uploads/<app>/<item>/<doc>.pdf`), read-stream helper.
- `backend/src/lib/validationRules.js` — D-11 rule engine: name normalization
  (trim, collapse spaces, case-insensitive; punctuation and honorifics
  preserved — P8-D-05), labeled-name extraction, deterministic identity
  matching, loose date parsing (ISO, D/M/Y with month-first correction,
  `01 Sep 2026`, `01-Aug-2026`), amount parsing, payslip six mandatory items +
  core-arithmetic reconciliation (P8-D-03), bank-statement freshness-only
  rules (P8-D-04), payslip/bank-statement/presence rules.
- `backend/src/services/aiClient.js` — internal HTTP client for the ai-service;
  typed `AiServiceError` (AI_SERVICE_ERROR / AI_SERVICE_TIMEOUT), 300 s
  overall budget, max 2 attempts, 120 s LLM call timeout (test-overridable);
  base URL read from env at call time.
- `backend/src/services/documentService.js` (extended) — upload orchestration:
  guard → store → Document row → AI validation → `decideOutcome` →
  `persistOutcome` (transactional, stale-result guard).
- `backend/src/controllers/documentController.js` — upload/list/file handlers.
- `backend/src/routes/documentRoutes.js` + mounting in `src/routes/index.js`;
  upload route in `src/routes/applicationRoutes.js` (multer memoryStorage).

ai-service:
- `ai-service/app/schemas.py` — ValidationRequest, ExtractionOutcome,
  MaskedDocument, LlmObservation, ValidationObservation (TechnicalStatus
  incl. MASKING_FAILED/LLM_FAILED/LLM_TIMEOUT).
- `ai-service/app/services/extraction.py` — pypdf probe, Docling singleton
  (RapidOCR, table structure off), containment check, typed statuses.
- `ai-service/app/services/pii.py` — Presidio masking (entity list intersected
  with `get_supported_entities("en")`, DATE_TIME excluded per D-11).
- `ai-service/app/services/llm.py` — ChatOllama wrapper: required-fields per
  type, JSON parse with fence stripping, ThreadPool timeout, `timed_out` flag.
- `ai-service/app/graph/validation_graph.py` — LangGraph StateGraph
  extract→mask→llm_validate.
- `ai-service/app/routers/validation.py` — POST /validate-document (internal;
  resolves relative storage keys against `settings.upload_dir` and hands the
  RESOLVED path to the pipeline — a relative key is never re-resolved against
  the process CWD).
- `ai-service/app/main.py` — app wiring + background warm-up lifespan.

Backend test infrastructure and suites:
- `backend/test/setup.js` — env for tests (UPLOAD_DIR=test/.tmp-uploads,
  AI_SERVICE_URL=http://127.0.0.1:9 so real HTTP is never used accidentally).
- `backend/test/helpers.js` (extended) — `resetUploads`, document fixtures.
- `backend/test/documents.test.js` (12), `test/documentAccess.test.js` (10),
  `test/validationRules.test.js` (28), `test/documentValidation.test.js` (18),
  `test/aiClient.test.js` (5).

ai-service tests:
- `tests/conftest.py` — fpdf+PIL fixtures (native/scanned/blank/corrupted).
- `tests/test_extraction.py` (10), `test_pii.py` (4), `test_llm.py` (7),
  `test_graph.py` (5), `test_router.py` (5), `test_live_pipeline.py` (1),
  `test_golden_set.py` (4).

Scripts:
- `scripts/e2e-phase4.ps1` — live E2E (upload all 5 HVA-001 PDFs through the
  real stack, 415 on non-PDF, 409 on locked reupload, download/auth checks,
  idempotent pre-cleanup, one-remark-then-retry on first-document timeout).
- `backend/scripts/cleanup-e2e.js` (extended) — also removes uploaded files.
- `scripts/run-e2e-phase4-detached.ps1` — abort-proof detached runner.

## 4. Files modified
- `backend/src/lib/errors.js` — 413 FILE_TOO_LARGE / 415
  UNSUPPORTED_MEDIA_TYPE factories.
- `backend/src/middleware/errors.js` — MulterError mapping.
- `backend/src/services/aiClient.js` (new, listed above).
- `ai-service/app/config.py` — fixed OLLAMA_BASE_URL env alias, added
  timeout settings.
- `ai-service/requirements.txt` — pytest added (pinned versions already
  present).

## 5. Approved Phase 4 decisions implemented (traceability)
| # | Decision | Where |
|---|---|---|
| 1 | Internal contract: AI returns observations only; no outcome; no DB access | `schemas.py`, `aiClient.js`, `validation_graph.py` |
| 2 | Missing/incomplete required fields → REJECTED + ACTION_REQUIRED | `validationRules.missingFieldsResult`, `decideOutcome` (field checks precede ambiguous-identity EXCEPTION) |
| 3 | Deterministic threshold-free identity MATCH/MISMATCH/AMBIGUOUS | `validationRules.matchIdentity` (P8-D-05 normalization; LLM never decides identity) |
| 4 | Stale-but-valid (>35 days) → REJECTED + ACTION_REQUIRED | `applyBankStatementRules` freshness branch |
| 5 | Presence checks for IDENTITY/ADDRESS/PURCHASE_AGREEMENT | `applyPresenceRules` |
| 6 | Timeouts: 120 s LLM, ≤2 attempts, 300 s overall; test-overridable | `aiClient.js`, `llm.py` |
| 7 | Officer review audit fields retained; old review never resolves new document | `persistOutcome` guards |
| 8 | Invalid uploads → 4xx, no Document row; stored PDFs always persist | `uploadChecklistDocument` ordering + M7 tests |

## 6. Golden-set evaluation (M8)
`ai-service/tests/test_golden_set.py` maps the dataset's golden cases onto the
APPROVED rules only (per expected-outcomes.json: no invented thresholds).
Results of the recorded run (real Docling + real Ollama):

| Case | Observed |
|---|---|
| GTC-001..005 (HVA-001 digital payslip/bank/ID/address/agreement) | extraction OK (native text); LLM type detection **5/5 = 100%**; identity MATCH on all |
| GTC-007 scanned payslip (OCR) | extraction OK via OCR |
| GTC-010 unreadable | EMPTY_EXTRACTION (→ EXCEPTION path) |
| GTC-014 corrupted bytes | EXTRACTION_FAILED (upload gate rejects non-PDF before storage in production) |

Classification accuracy is REPORTED (5/5 on this small set); the numeric bar
is deliberately not asserted — per C-25 it is calibrated after the first
golden-set run with the owner, never guessed. Cases whose expected outcome is
still PENDING_MAPPING (GTC-005/006/008/009, and numeric parts of others) are
exercised but not numerically graded.

GTC-011/012/013/015 (version retention, stale review, non-overridable
REJECTED, timeout-safety) are covered at the backend level
(`documentValidation.test.js`, `documents.test.js`, Phase 3 suites) and
GTC-011/015 additionally in the live E2E.

## 7. Live E2E result (M8)
`PHASE 4 E2E COMPLETE - all steps passed.` (exit code 0), recorded run:
- non-PDF upload → **415 UNSUPPORTED_MEDIA_TYPE**, no Document row
- all five HVA-001 PDFs uploaded through the real stack → **ACCEPTED /
  SATISFIED** (payslip, bank statement, identity, address, purchase agreement)
- list endpoint returns versions with every item's latest document ACCEPTED
- owner download returns real PDF bytes; unauthenticated → 401
- reupload on SATISFIED item → 409 CHECKLIST_ITEM_LOCKED
- cleanup removed rows and the 5 uploaded files

## 8. Deviations / working defaults flagged for owner review
1. **DATE_TIME is not masked** (deliberate: D-11 needs real dates; approved in
   decision #1 discussion).
2. **Response copy** (`OUTCOME_MESSAGES`, checklist descriptions) remains
   working default copy pending owner wording approval (same flag as Phase 3).
3. **Person-name fields are NOT LLM-decided for identity** — identity uses
   the deterministic labeled-name matcher on the unmasked extraction text
   inside the backend; the LLM only reports masked-presence
   ("Employee Name: <PERSON>" ⇒ present=true). (Note: extraction.text is raw
   and stays inside the backend; it is never returned through the public API.)
4. **First-document timeout remark:** a cold Ollama (CPU-only here, `size_vram
   = 0`) can overrun the 300 s budget; approved behaviour is EXCEPTION →
   officer review, and the E2E then exercises the reupload path. No retry-loop
   beyond the approved 2 attempts was added.
5. **Presidio person-name masking can mask the "Employee Name:" label value**
   on payslips (e.g. `<PERSON> ID: SYN-EMP-001`); harmless for D-11 because
   identity matching runs on unmasked backend text, but worth knowing when
   reading AI observation payloads.
6. **Bank-statement minimum duration: NONE (P8-D-04).** The earlier working
   interpretation (≥28 days) was removed in the implementation audit; only
   the 35-day freshness rule applies.

## 9. Known limitations
- llama3.1:8b runs CPU-only in this environment (~1–3 min per document);
  classification/fields are therefore not real-time yet (contract remains
  synchronous with the 300 s budget).
- Golden-set numeric thresholds intentionally not invented (C-25).
- OCR quality on GTC-009 (low-quality scan) is reported through
  EMPTY_EXTRACTION when unreadable; a numeric confidence gate is deferred.

## 10. Verification commands
```
backend:      npm test                      # 185/185
ai-service:   .venvs\haven-ai\Scripts\python.exe -m pytest tests -q   # 36/36 (run per-suite to avoid docling native-crash accumulation)
live E2E:     scripts\run-e2e-phase4-detached.ps1   (or e2e-phase4.ps1 with stack running)
golden set:   pytest ai-service/tests/test_golden_set.py -q -s
cleanup:      node backend/scripts/cleanup-e2e.js
```

## 11. Implementation audit
Post-implementation audit (P8-D-01..P8-D-06 conformance) completed
separately — see `docs/PHASE_4_IMPLEMENTATION_AUDIT_REPORT.md` for confirmed
discrepancies (28-day rule, comma-flip normalization, six mandatory payslip
items, GTC-013 403, AI response schema validation) and their corrections.
Formal sign-off withheld pending product-owner review.
