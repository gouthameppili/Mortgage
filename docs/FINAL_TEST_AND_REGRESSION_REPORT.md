# Final Test and Regression Report

**Project:** Haven — Mortgage Application Tracker & Document Copilot (BNK-07)  
**Date:** 3 November 2026  
**Execution Agent:** Antigravity (Gemini)  
**Overall Quality Verdict:** **100% PASS RATE ACROSS ALL AUTOMATED SUITES**

---

## 1. Executive Summary & Test Counts

| Layer / Service | Test Framework | Test Files | Total Tests | Passed | Failed | Skipped | Pass Rate | Execution Time |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Node Backend** | Vitest 4.1 / Supertest | 14 | 224 | 224 | 0 | 0 | **100%** | 46.2s |
| **React Frontend** | Vitest 4.1 / RTL | 6 | 76 | 76 | 0 | 0 | **100%** | 5.4s |
| **Python AI Service** | Pytest 9.2 | 3 | 34 | 34 | 0 | 0 | **100%** | 88.6s |
| **GTC-002 Live Benchmark** | PowerShell / REST | 1 | 5 | 5 | 0 | 0 | **100%** | ~170s |
| **TOTAL** | — | **24** | **339** | **339** | **0** | **0** | **100%** | — |

---

## 2. Backend Automated Test Suite Breakdown (224 Tests)

1. `test/validationRules.test.js` (**40 tests, 9ms**):
   - Payslip identity match, date validation, freshness window (35-day rule).
   - Core payslip arithmetic: `gross - deductions = net pay`.
   - Optional allowance/deduction breakdown reconciliation.
   - Bank statement 4-field presence, period dates, freshness, balance numeric validity.
   - Passport/license/purchase agreement presence rules.
2. `test/finalWorkflows.test.js` (**16 tests, 1.36s**):
   - **Workflow A:** Successful application creation, submission, checklist satisfaction, officer inspection, processor transition gates 1, 2, 3, stage history audit trail, copilot context.
   - **Workflow B:** Document rejection on identity mismatch, `ACTION_REQUIRED` status, officer override `403 Forbidden` rejection, audit immutability.
   - **Workflow C:** Document exception, `EXCEPTION` status, officer manual review & resolution with mandatory justification, audit persistence.
   - **Workflow D:** Multi-role RBAC: Applicant B cannot read Applicant A application (403), cannot access Copilot messages (403), Applicant cannot access staff endpoints (403), Officer cannot advance stages (403), Unassigned officer cannot view application (403).
   - **Workflow E:** AI failure simulation: returns safe 502/504 error, never crashes backend, never saves corrupted assistant messages.
3. `test/documentValidation.test.js` (**23 tests, 9.2s**):
   - In-flight race guards (newer upload outcome never overwritten by slower older run).
   - Stale-review protection (`SATISFIED` item cannot be overwritten by validation result).
   - Technical exception handling and fallback.
4. `test/copilot.test.js` (**20 tests, 1.25s**):
   - Copilot auth, IDOR ownership check, message pagination, Chroma retrieval, AI service timeout / error mapping.
5. `test/documents.test.js` (**20 tests, 1.1s**):
   - PDF magic bytes verification, 10 MB cap enforcement, memory storage buffer handling.
6. `test/applications.test.js` (**19 tests, 1.0s**):
   - Application CRUD, draft status, submission, officer assignment, pagination.
7. `test/officer.test.js` (**16 tests, 816ms**):
   - Officer worklist isolation, application review, exception resolution, 403 on rejected items.
8. `test/stageTransitions.test.js` (**16 tests, 737ms**):
   - Processor transition gates, mandatory checklist gating, future date requirements.
9. `test/auth.test.js` (**15 tests, 850ms**):
   - Registration, login, bcrypt verification, JWT generation & expiry.
10. `test/documentAccess.test.js` (**10 tests, 7.8s**):
    - Document download permissions, applicant data isolation, path traversal prevention.
11. `test/notifications.test.js` (**9 tests, 729ms**):
    - Notification creation, unread count, mark-as-read.
12. `test/middleware.test.js` (**9 tests, 308ms**):
    - JWT verification, role-based authorization guards, request ID injection.
13. `test/aiClient.test.js` (**8 tests, 381ms**):
    - HTTP proxying to AI service, error propagation, payload formatting.
14. `test/db.test.js` (**3 tests, 47ms**):
    - Prisma SQLite database connection, transaction rollback, constraint enforcement.

---

## 3. Frontend Automated Test Suite Breakdown (76 Tests)

1. `src/App.render.test.jsx` (**29 tests, 2.3s**):
   - Full routing tree, anonymous visitor redirection, Applicant dashboard for Arjun Mehta, application list, empty states, document centre, officer queue, processor worklist, 404 page, role guard barriers.
2. `src/services/__tests__/workflow.test.js` (**18 tests, 794ms**):
   - State transition simulations, mock API lifecycle, refuse invalid moves, role access guards.
3. `src/components/domain/__tests__/CopilotPanel.test.jsx` (**12 tests, 495ms**):
   - Copilot slide-over opening, real JWT connect step, optimistic message rendering, source chip rendering, rollback on error.
4. `src/services/__tests__/copilotService.test.js` (**11 tests, 14ms**):
   - Copilot client API methods, token injection, message normalization, error mapping.
5. `src/pages/auth/__tests__/LoginPage.test.jsx` (**4 tests, 434ms**):
   - Form inputs, validation errors, submit triggers, session persistence.
6. `src/components/__tests__/StageTracker.test.jsx` (**2 tests, 37ms**):
   - 5-stage progress tracker rendering, current stage highlighting, completed stage checks.

---

## 4. AI Service Test Suite Breakdown (34 Tests)

1. `tests/test_copilot_graph.py` (**23 tests, 60s**):
   - Query classification (Application / Knowledge / Combined).
   - Prompt injection rejection (`INPUT_REJECTED` without calling LLM).
   - System prompt probe rejection.
   - Cross-applicant request rejection.
   - Loan approval prediction refusal (`UNSUPPORTED_QUESTION`).
   - PII masking verification (Presidio analyzer).
   - Bounded grounded generation with citations.
2. `tests/test_copilot_router.py` (**6 tests, 8s**):
   - `/copilot/chat` endpoint schema, validation errors, refusal pass-through.
3. `tests/test_knowledge.py` (**5 tests, 20s**):
   - Chroma vector store similarity retrieval, passage formatting, k constraint, empty store safe degradation.

---

## 5. Live GTC-002 Benchmark Convergence (5 Runs)

- **Attempt 1:** Latency 68.51s, Status 201, Decision `ACCEPTED`, Item `SATISFIED`.
- **Attempt 2:** Latency 28.86s, Status 201, Decision `ACCEPTED`, Item `SATISFIED`.
- **Attempt 3:** Latency 24.90s, Status 201, Decision `ACCEPTED`, Item `SATISFIED`.
- **Attempt 4:** Latency 24.86s, Status 201, Decision `ACCEPTED`, Item `SATISFIED`.
- **Attempt 5:** Latency 25.49s, Status 201, Decision `ACCEPTED`, Item `SATISFIED`.
- **Summary:** 5 / 5 passed (100% convergence), Average warm latency 26.02s.

