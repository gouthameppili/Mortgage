# Phase 5 Completion Report — AI Status Copilot (Haven / BNK-07)

**Date:** 2026-11-03 · **Scope:** the applicant-facing AI Status Copilot end to end
(frontend chat panel → Node backend endpoints → FastAPI/LangGraph AI service), built on
the approved Phase 2–4 foundations without modifying them.

> Note on numbering: the React frontend build is documented separately in
> `docs/PHASE_5_COMPLETION_REPORT.md`. This report covers the AI Status Copilot build
> (PRD US-08/US-09, LLD 4 – Copilot Workflow). File and code comments in all three
> services refer to it as "Phase 5 Copilot".

## 1. Summary of implemented functionality

The copilot answers "where are we?" from the application's **real state** and general
mortgage questions from a **Chroma knowledge base with citations**, and refuses
anything else. Responsibilities are strictly layered (LLD 4 approved flow):

- **Node backend (sole authority):** two applicant-only endpoints
  (`GET/POST /api/applications/{id}/copilot/messages`). Per question it re-resolves the
  live application state (stage, checklist + latest validation results, review
  decisions, outstanding mandatory count, needs-attention flag, stage history),
  persists the user message, sends question + minimal PII-free context + recent
  history to the internal AI service `/copilot/chat`, validates the response shape
  before trusting it, persists the assistant message, and returns the approved
  `CopilotAnswerResponse` shape (`userMessage`, `assistantMessage`, `answer`,
  `sources[]`). Only the owning APPLICANT may read or ask (route RBAC + ownership
  check = IDOR defence). AI unreachable/timeout/malformed maps to the approved
  502 `AI_SERVICE_ERROR` / 504 `AI_SERVICE_TIMEOUT`; no assistant row is ever
  persisted from a failed run.
- **AI service (FastAPI + LangGraph):** internal `POST /copilot/chat` (localhost-only,
  no DB access). One bounded state graph — `classify → guard → (retrieve) → respond`:
  rule-based routing (APPLICATION / KNOWLEDGE / BOTH), deterministic guards
  (prompt-injection, cross-applicant probing, outcome-prediction / rate questions),
  Presidio PII masking of the question and recent history before anything reaches the
  LLM, conditional Chroma retrieval (nomic-embed-text, k=4) over the approved
  8-document mortgage reference corpus, and grounded generation (Ollama llama3.1:8b,
  temperature 0, JSON-constrained, 2 attempts, per-call deadline). Safe fixed answers
  for rejected / unsupported / missing-information cases; run statuses
  `OK | INPUT_REJECTED | UNSUPPORTED_QUESTION | MISSING_INFORMATION | LLM_FAILED |
  LLM_TIMEOUT`.
- **Frontend (React):** the approved "Ask Haven ↗" FAB and the dashboard "Need help?
  Ask Haven Assistant" bar now open a real `CopilotPanel` chat modal. The panel
  manages its **own real backend JWT session** (sessionStorage key
  `haven.copilot.apiToken`), deliberately separate from the approved mock demo
  session: connect step (login or register against the real backend), paginated
  history (oldest-first, "Load earlier messages"), suggested questions, optimistic
  send with rollback, source-citation chips on grounded answers, explicit
  "sources are not kept in history" footnote, and honest loading / error / 401
  (session expired → back to connect step) states. Logout also clears the copilot
  token.

Conversation persistence is real (Prisma `Message` entity, chronological), so history
survives refresh (C-19). Database state is fetched **per question**; history is never
the source of truth.

## 2. Contract documents inspected

- `CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml` — copilot message endpoints, auth
  endpoints, error envelope, `CopilotAnswerResponse` / `CopilotSource` schemas.
- `CapStone/CAP-DOCS/SYSTEM DESIGN/LLD 4 – Copilot Workflow.svg` — approved
  orchestration flow (classify / guard / retrieve / respond boundaries).
- `docs/REQUIREMENTS_DECISION_LOG.md` — C-17, C-18, C-19, D-12 (KB corpus), D-13
  (applicant-only audience), BR-21 guardrails, FR-12/FR-13.
- `docs/PRD.md` US-08/US-09 — grounded answers with sources, refusals, persistent
  conversation.
- `haven_synthetic_dataset/knowledge-base/mortgage-reference/` — approved KB corpus.

## 3. Files created and modified

AI service (`haven-mortgage-capstone/ai-service/`):
- `app/graph/copilot_graph.py` — LangGraph state machine (classify, guard, retrieve,
  respond) with the deterministic guardrail pattern sets.
- `app/services/copilot_llm.py` — grounded generation: prompt assembly, JSON
  validation, retry/timeouts, safe fallback statuses.
- `app/services/knowledge.py` — Chroma retriever (lazy collection, safe degradation
  to empty results).
- `app/routers/copilot.py` — internal `POST /copilot/chat` route.
- `app/schemas.py` — copilot request/answer/context Pydantic models (added to the
  Phase 4 file).
- `app/config.py` — copilot settings block (retrieval k, history limit, context
  budget, LLM timeout, attempts).
- `app/main.py` — mounted the copilot router.
- `scripts/ingest_knowledge.py` — KB ingestion (heading-based chunking, metadata for
  citations, `--reset`).
- `tests/test_copilot_graph.py`, `tests/test_copilot_router.py`, `tests/test_knowledge.py`
  — 34 passing copilot tests.

Backend (`haven-mortgage-capstone/backend/`):
- `src/routes/applicationRoutes.js` — copilot message routes mounted (auth + RBAC +
  Zod query/body validation).
- `src/controllers/copilotController.js` — thin HTTP layer.
- `src/services/copilotService.js` — authorization, live context builder, persistence,
  AI call, failure mapping.
- `src/services/aiClient.js` — added `askCopilot` + `isValidCopilotAnswer`
  (response-shape validation, single attempt, 120 s deadline; maps to
  `AI_SERVICE_ERROR`/`AI_SERVICE_TIMEOUT`).
- `src/validators/copilotSchemas.js` — message/pagination schemas.
- `test/copilot.test.js`, `test/aiClient.test.js` — copilot suite (auth, IDOR,
  validation, pagination, persistence, AI failure mapping).

Frontend (`haven-mortgage-capstone/frontend/`):
- `src/services/apiClient.js` — real fetch client (`ApiError` with the backend error
  envelope; timeout → 504, unreachable → 502 codes).
- `src/services/copilotService.js` — the only service that talks to the real backend
  (own JWT in sessionStorage; connect/register/list/ask; clears the token on 401).
- `src/components/domain/CopilotPanel.jsx` — chat modal (connect step, paginated
  history, optimistic send, citations, states).
- `src/components/domain/AskHavenLauncher.jsx` — rewritten from the Phase 5
  "not implemented" placeholder to open the real panel (bar + FAB variants).
- `src/pages/applicant/ApplicantDashboardPage.jsx`,
  `src/pages/applicant/ApplicationDetailPage.jsx` — pass `applicationId` (and label)
  to the launchers.
- `src/context/AuthContext.jsx` — logout clears the copilot token.
- `src/services/__tests__/copilotService.test.js`,
  `src/components/domain/__tests__/CopilotPanel.test.jsx` — 23 new tests.
- `src/App.render.test.jsx` — placeholder test updated to assert the real connect step.

**Not touched:** all approved Phase 2–4 backend/AI behaviour, the mock service layer
and demo flows (except the launcher rewiring and logout token clear), and the KB
corpus content.

## 4. Approved decisions implemented (traceability)

| Decision | Implementation |
| --- | --- |
| C-17 (grounded answers: live state + KB with sources; refusal when unavailable) | Backend context per question; Chroma retrieval with citation metadata; `MISSING_INFORMATION` refusal with a fixed safe answer |
| C-18 (prohibitions: no invented status, no approval prediction, no underwriting, no cross-applicant data, injection-resistant) | Deterministic guards + prompt-level rules + fixed refusal answers; application context excludes PII/amounts; graph never touches the DB |
| C-19 (conversation persists; recent messages only; DB state per question) | `Message` rows persisted; last 8 turns sent as context; context re-resolved on every ask |
| D-12 (KB corpus: 10–20 synthetic public-domain explainers) | 8 markdown reference documents ingested into Chroma (`mortgage_knowledge` collection) with title/document/section/reference metadata |
| D-13 (applicant-only copilot) | Route RBAC allows only `APPLICANT`; ownership check returns 403 for other users' applications and for staff roles |
| BR-21 | Guard tests cover injection, cross-applicant probes, outcome/rate questions |
| FR-13 | History pagination contract (`?page&pageSize`) and persistent `Message` storage |

## 5. Data flow — one copilot turn

```
Applicant (CopilotPanel)
  │ POST /api/applications/{id}/copilot/messages { message }   (Bearer: copilot JWT)
  ▼
Node backend
  │ 1. authenticate (JWT) + RBAC (APPLICANT) + ownership (401/403/404)
  │ 2. persist APPLICANT Message row
  │ 3. resolve live state: application + checklist + latest validations +
  │    review decisions + outstanding count + needs-attention + stage history
  │ 4. build minimal PII-free context + last 8 history turns
  │ 5. POST http://localhost:8000/copilot/chat (validated, 120 s deadline)
  ▼
AI service (LangGraph)
  │ classify → guard (injection / cross-applicant / unsupported → fixed answer;
  │            Presidio mask of question + history)
  │ retrieve? → Chroma (nomic-embed-text, k=4) over the approved KB
  │ respond   → Ollama llama3.1:8b, temperature 0, JSON answer + citations
  │            (2 attempts, 90 s LLM timeout) or fixed safe refusal
  ▼
Node backend
  │ 6. validate answer shape (status/source refs) — malformed ⇒ 502, nothing persisted
  │ 7. LLM_FAILED ⇒ 502 / LLM_TIMEOUT ⇒ 504, nothing persisted
  │ 8. persist COPILOT Message row (answer only)
  ▼
CopilotPanel renders assistant answer + source chips (citations are session-only)
```

## 6. Verification

- **Backend:** `npx vitest run` → **205/205 passed** (13 files), including
  `copilot.test.js` (unauthenticated 401, non-owner/staff 403, unknown application
  404, validation errors, pagination contract, persistence ordering, AI
  timeout/malformed → 502/504 with no assistant row) and `aiClient.test.js`
  (response-shape validation, timeout/error classification).
- **AI service:** pytest → **34 copilot tests passed** (`test_copilot_graph.py`,
  `test_copilot_router.py`, `test_knowledge.py`); full suite with live-model tests
  deselected (`-k "not golden and not live_pipeline and not live_ollama"`) →
  **65 passed, 6 deselected**.
- **Frontend:** `npx vitest run` → **73/76 passed**. All 23 new copilot tests pass
  (service + panel), plus the updated App-level copilot-open test. The 3 remaining
  failures are **pre-existing and out of scope** (listed in §8).

## 7. Limitations

- **Sources are not persisted.** Citations are returned by the POST and shown for the
  current session only; reloading history shows answers without citation chips. The
  UI states this explicitly. (The approved contract has no `MessageSource` entity.)
- **Applicant-only (D-13).** Officers/processors get 403; no staff UI was added.
- **Own application only.** The panel operates on the application the launcher was
  opened from; the conversation endpoint is per-application.
- **Separate real session.** The demo (mock) session and the copilot's real backend
  session are independent by design: the panel requires its own login/register even
  when a demo session is active.
- **Golden-set / live E2E for the copilot was not run in this session.** Live-model
  tests exist but are deselected by default; a live-stack run against a seeded
  backend + Ollama is still to be demonstrated for sign-off (§9).
- **English-only, small KB.** Refusals cover questions the 8-document KB cannot
  support; retrieval failure degrades to `MISSING_INFORMATION` rather than a crash.
- **Pre-existing frontend failures** (unrelated files, not introduced by this phase):
  `StageTracker.test.jsx` ("Found multiple elements with the text: Document
  Verification"), `LoginPage.test.jsx` ("Demo accounts (mock session — …)" text
  matcher), `App.render.test.jsx` dashboard case (asserts the empty-state CTA
  "Start a new application" although the seeded demo user has applications and the
  header CTA is "New application").

## 8. Phase integrity confirmation

- Backend regression green (205/205) — no Phase 2/3/4 behaviour changed.
- AI-service validation pipeline untouched by the copilot work (separate graph,
  router, and service modules; shared config only).
- Frontend mock layer unchanged; the copilot is the only real-API surface, per the
  approved correction design (`PHASE_5_DESIGN_CORRECTION_REPORT.md` launcher
  wireframes now wired to the real implementation).

## 9. Approvals needed / review points

1. **Live-stack E2E demonstration** (Ollama + ai-service + backend + frontend up;
   real login → grounded answer → refusal → persistence across refresh) before
   formal sign-off — unit/integration suites are green but the live copilot demo
   itself was not executed in this session.
2. **Copilot answer-correctness acceptance check** against the PRD acceptance
   criterion ("question set checked against live DB state: no fabricated stage or
   status, correct handling of missing data") — recommend a short scripted
   question set demo.
3. Any wording approval for the fixed refusal answers / connect-step copy
   (same flag as Phase 3/4 working defaults).

**Stop point:** Phase 5 (AI Status Copilot) only. No next-phase work was started.
