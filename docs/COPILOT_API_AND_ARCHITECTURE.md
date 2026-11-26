# Copilot API & Architecture — AI Status Copilot (Haven / BNK-07)

**Date:** 2026-11-03 · Companion to `docs/PHASE_5_COPILOT_COMPLETION_REPORT.md`.
Documents the three-layer architecture, the public and internal API contracts, the
persistence rules, guardrails, configuration and KB ingestion for the applicant-facing
Status Copilot (PRD US-08/09, LLD 4).

## 1. Component architecture

```
React frontend (5173)                Node backend (3000)                AI service (8000, FastAPI)
┌──────────────────────────┐        ┌──────────────────────────┐       ┌─────────────────────────────┐
│ AskHavenLauncher         │        │ applicationRoutes        │       │ routers/copilot.py          │
│  (dashboard bar / FAB)   │        │  └ /:id/copilot/messages │       │  └ POST /copilot/chat       │
│ CopilotPanel (modal)     │──────▶ │ controllers/copilot      │─────▶ │ graph/copilot_graph.py      │
│ copilotService           │  HTTPS │  └ services/copilot      │ HTTP  │  classify → guard →         │
│  (own JWT, sessionStorage)│ fetch │  └ services/aiClient     │ fetch │    (retrieve) → respond     │
│ apiClient (error envelope)│       │ repositories + Prisma    │       │ services/{knowledge,        │
└──────────────────────────┘        │  Message entity (SQLite) │       │   copilot_llm,pii}.py,      │
                                    └──────────────────────────┘       │  Chroma + Ollama llama3.1:8b│
                                                                       └─────────────────────────────┘
```

Ownership boundaries (LLD 4):

| Concern | Owner |
| --- | --- |
| Authentication, RBAC, IDOR/ownership | Node backend |
| Live application state (fetched per question) | Node backend (Prisma/SQLite is the only DB) |
| Persistence of user/assistant messages | Node backend (Prisma) |
| AI orchestration, guardrails, RAG, generation | AI service (no DB access, localhost-only) |
| Business decisions (stages, reviews, validation outcomes) | Node backend — the copilot never changes them |

## 2. Public API contract (Node backend, OpenAPI-aligned)

Base: `/api` · JWT Bearer · error envelope `{ error: { code, message, details?, requestId? } }`.

### GET /api/applications/{id}/copilot/messages

Conversation history for one owned application, **oldest first** (page 1 = oldest).

- Query (validated): `page` (int ≥ 1, default 1), `pageSize` (int 1..100, default 50).
- Auth: `APPLICANT` only; 403 for staff roles and for other applicants' applications
  (IDOR); 404 for unknown application; 401 when unauthenticated.
- `200` →
  ```json
  {
    "items": [
      { "id": "…", "senderType": "APPLICANT|COPILOT", "content": "…", "createdAt": "ISO-8601" }
    ],
    "page": 1, "pageSize": 50, "total": 12
  }
  ```

### POST /api/applications/{id}/copilot/messages

One grounded copilot turn.

- Body (validated): `{ "message": string (1..4000, trimmed) }` — `additionalProperties: false`.
- Same auth/404/403 rules; 400 `VALIDATION_ERROR` for an empty/oversized message.
- `200` →
  ```json
  {
    "userMessage":      { "id": "…", "senderType": "APPLICANT", "content": "…", "createdAt": "…" },
    "assistantMessage": { "id": "…", "senderType": "COPILOT",   "content": "…", "createdAt": "…" },
    "answer": "grounded or fixed safe answer text",
    "sources": [ { "title": "…", "documentName?": "…", "section?": "…", "reference?": "…" } ]
  }
  ```
- Failure semantics:
  - AI unreachable / malformed response → `502 AI_SERVICE_ERROR` (HTTP 404/5xx from the
    AI service is also a 502; the backend never trusts a malformed shape).
  - Overall deadline exceeded → `504 AI_SERVICE_TIMEOUT`.
  - In all failure cases the user message **stays persisted** (honest record) and **no
    assistant message is created** — the applicant can simply ask again.

### Auth endpoints used by the copilot panel

- `POST /api/auth/login` `{ email, password }` → `{ token, tokenType, user }`.
- `POST /api/auth/register` `{ name, email, password }` → `{ token, tokenType, user }`.
- The frontend stores the copilot token in `sessionStorage["haven.copilot.apiToken"]`,
  separate from the mock demo session; logout clears it.

## 3. Internal API contract (backend ⇄ AI service)

`POST http://localhost:8000/copilot/chat` — localhost-only service call; **not** part of
the public OpenAPI contract; only the Node backend calls it.

Request (`CopilotChatRequest`):

```json
{
  "question": "string (1..4000)",
  "application_context": {                        // built fresh per question by the backend
    "application_id": "…", "status": "ACTIVE|DRAFT|ON_HOLD|…",
    "current_stage": "Document Collection|…", 
    "checklist": [ { "type": "…", "description": "…", "status": "…", "is_mandatory": true,
                     "latest_validation_result": "…", "latest_reason": "…",
                     "review_decision": "…", "review_reason": "…" } ],
    "outstanding_mandatory_count": 2,
    "needs_attention": true,
    "stage_history": [ { "previous_stage": "…", "new_stage": "…", "changed_at": "ISO" } ]
  },
  "conversation_history": [ { "sender_type": "APPLICANT|COPILOT", "content": "masked text", "created_at": "ISO" } ],
  "llm_timeout_ms": 90000
}
```

Context minimality rule: no property address, no amounts, no officer identity, no
applicant PII — the copilot reasons from stage/checklist state and KB material only.

Response (`CopilotAnswer`):

| `status` | `answer` | Meaning |
| --- | --- | --- |
| `OK` | grounded answer text (+ `sources[]`) | produced by the LLM from context/KB only |
| `INPUT_REJECTED` | fixed safe answer | injection / cross-applicant probe / masking failure |
| `UNSUPPORTED_QUESTION` | fixed safe answer | approval prediction, rates, underwriting advice |
| `MISSING_INFORMATION` | fixed safe answer | KB retrieval found nothing relevant (or context missing) |
| `LLM_FAILED` | `null` | backend maps to `502 AI_SERVICE_ERROR` |
| `LLM_TIMEOUT` | `null` | backend maps to `504 AI_SERVICE_TIMEOUT` |

Source refs mirror the Chroma metadata: `{ title, document_name?, section?, reference? }`
(camel-cased by the backend serializer into the public `sources[]`).

## 4. LangGraph pipeline (AI service)

```
START → classify ─→ guard ─(rejected/unsupported)─→ respond(fixed answer) → END
                       │  else
                       ├─ APPLICATION → respond (grounded from context)
                       └─ KNOWLEDGE/BOTH → retrieve (Chroma, k=4) → respond
```

- **classify** — rule-based: application-phrasing hints vs knowledge hints →
  `APPLICATION | KNOWLEDGE | BOTH`.
- **guard** — deterministic pattern screening (conservative to avoid false positives):
  prompt-injection phrases, cross-applicant requests, outcome/rate questions → fixed
  safe answers without any LLM call; then Presidio masks the question and the recent
  history; masking failure ⇒ `INPUT_REJECTED` (raw text never reaches the LLM).
- **retrieve** — Chroma over the approved `mortgage_knowledge` collection
  (nomic-embed-text embeddings); failure degrades to an empty result set.
- **respond** — `OK` answers come from a JSON-constrained llama3.1:8b call
  (temperature 0, ≤ 2 attempts, bounded context ≈ 6000 chars, 90 s per-call timeout);
  unparseable model output retries, then `LLM_FAILED`. Fixed refusal texts are
  deterministic constants, never model-invented.

## 5. Persistence rules

- `Message` entity (`applicationId`, `senderId`?, `senderType` `APPLICANT|COPILOT`,
  `content`, `createdAt`): user message persisted **before** the AI call; assistant
  message persisted **only** on a valid answer.
- History endpoint is strictly chronological ascending with a stable tie-break
  (`createdAt asc, id asc`) and pagination metadata.
- The copilot never writes `Application`, `ChecklistItem`, `StageHistory`,
  `Notification`, or `Document` rows.

## 6. Configuration

Backend (`backend/.env` / defaults): `AI_SERVICE_URL` (default
`http://localhost:8000`), copilot call deadline 120 s, LLM timeout sent 90 s,
recent-history limit 8 turns, stage-history limit 10.

AI service (`AI_`-prefixed env, defaults in `app/config.py`): `AI_OLLAMA_BASE_URL`
(also `OLLAMA_BASE_URL`), models `llama3.1:8b` + `nomic-embed-text`,
`AI_CHROMA_COLLECTION_NAME=mortgage_knowledge`, `copilot_retrieval_k=4`,
`copilot_history_messages=8`, `copilot_max_context_chars=6000`,
`copilot_llm_timeout_s=90`, `copilot_max_attempts=2`, Chroma store at
`ai-service/storage/chroma`.

Frontend: Vite dev proxy targets the backend; `AI_SERVICE_TIMEOUT`-style client codes:
timeout → `AI_SERVICE_TIMEOUT` (504), unreachable → `AI_SERVICE_ERROR` (502).

## 7. Knowledge base ingestion

Corpus: `haven_synthetic_dataset/knowledge-base/mortgage-reference/*.md`
(8 documents: home-loan process, required documents, glossary, valuation,
bank assessment, document-quality checklist, credit & repayment, FAQs — general
educational material only; no applicant data, no invented rates/policy).

```powershell
& C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe ai-service\scripts\ingest_knowledge.py --reset
```

(Ollama must be running; embeddings are computed with nomic-embed-text and upserted
into the persistent Chroma collection with citation metadata. `--reset` recreates the
collection so a re-run always matches the current corpus.)

## 8. Frontend panel behaviour summary

- **Connect step** (no token / expired 401): sign in with a real Haven backend account
  or register; on success the panel loads page 1 of history.
- **Conversation**: oldest-first messages, "Load earlier messages" appends the next
  older page (accumulates, deduplicates, re-sorts by `createdAt`); optimistic user
  bubble is rolled back on failure; assistant answer + source chips rendered; a
  footnote states sources are not kept in history.
- **States**: loading skeletons (history + send), error alert with retry, 401 → token
  cleared → connect step, Escape closes (unless sending).
- **Applicant-only**: the panel is only reachable from applicant screens and always
  scoped to the application it was opened from.
