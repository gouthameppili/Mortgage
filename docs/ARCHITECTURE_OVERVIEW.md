# Architecture Overview — Haven (BNK-07)

## Approved decisions (see `../../docs/REQUIREMENTS_DECISION_LOG.md`)
D-01 build fresh · D-03 five stages · D-04 SQLite via Prisma · D-05 embedded Chroma, ports 3000/8000/5173/11434 · D-06 register + 8h JWT · D-07 extended entities · D-08 multer uploads (PDF signature, 10 MB) · D-09 PyRIT · D-10 auto-request is stretch · D-14 Docling+RapidOCR · D-15 llama3.1:8b.

## Topology

```
React SPA (5173)                Node/Express API (3000)                    Python FastAPI AI service (8000)
├─ pages (S1–S11)               ├─ routes → controllers → services        ├─ /health (Phase 1)
├─ components                   ├─ middleware: JWT, RBAC/authz,           ├─ /validate-document (Phase 3, LangGraph)
├─ context (auth)               │  Zod validation, pino, error handler    ├─ /copilot/chat      (Phase 3, LangGraph + RAG)
├─ api (axios typed client)     ├─ services: stage machine, checklist,    ├─ tools: Docling(+RapidOCR), backend
└─ 4 honest states/screen       │  validation orchestrator, AI proxy      │  identity rule, Presidio, LLM adapter (Ollama)
                                ├─ Prisma → SQLite (backend/prisma/dev.db)├─ Chroma embedded client → storage/chroma
                                └─ uploads via multer → storage/uploads   └─ Pydantic schemas; OpenTelemetry
```

**Rule:** React talks only to Node. Node owns auth, validation, data and the stage machine; it
calls the AI service over HTTP with timeout + fallback (FS §4). The AI service never writes the
database — decisions return through Node, which applies them authoritatively (BR-14).

## Document validation pipeline (Phase 3, per PRD US-06)
```
PDF upload (Node, multer + signature check)
  → AI service: Docling text extraction
  → empty/unusable? → RapidOCR fallback  → still unusable? → EXCEPTION
  → backend identity matching rule (payslip/bank statement)
  → Presidio PII masking
  → LLM (llama3.1:8b) structured validation (Pydantic-validated JSON)
  → Node applies ACCEPTED / REJECTED / EXCEPTION, updates ChecklistItem + Document
```
The LLM output is advisory; the backend decision logic is deterministic (BR-14/15).

## Copilot (Phase 3, per PRD US-08/09)
- Application-specific questions → live SQLite state read (fetched fresh per question via Node)
- General mortgage questions → Chroma KB retrieval with citations
- Guardrails: refusal on missing info; no approval prediction; per-applicant isolation; injection-resistant prompts; only recent history sent as context

## Data stores
| Store | Location | Notes |
|---|---|---|
| SQLite | `backend/prisma/dev.db` | Prisma migrations + seed; recreated from repo |
| Chroma | `storage/chroma/` | embedded persistent client inside the AI service |
| Uploads | `storage/uploads/` | PDFs, git-ignored |
| Processed | `storage/processed/` | extraction/processing artifacts, git-ignored |
| Ollama models | `C:\Users\GouthamEppili\.ollama\models` | llama3.1:8b (4.9 GB), nomic-embed-text |

## Cross-cutting
- **Security:** bcrypt hashing, JWT (8h), RBAC middleware, per-user/per-application isolation enforced in services and proven by tests
- **PII:** Presidio before any LLM call; pino redaction paths for password/token/email; no raw document text in logs
- **Observability:** pino structured logs; OpenTelemetry spans (console exporter first, Jaeger optional) on AI steps with prompt/latency/cost
- **Failure handling:** AI-service timeout → graceful fallback responses; refused transitions leave state unchanged; AI failure never produces SATISFIED
