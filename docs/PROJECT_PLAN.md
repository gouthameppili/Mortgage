# Project Plan — Haven (BNK-07)

Phases follow the approved discovery plan (`../../docs/DISCOVERY_REPORT.md` §15) adjusted for the
owner decision that **no Foundation app exists — everything is built fresh** (decision D-01).

## Phase 0 — Discovery & approvals ✅ (complete)
Discovery report + requirements decision log, approved by owner on 2026-11-02.

## Phase 1 — Environment, scaffold & requirements ✅ (complete)
- System audit; Ollama + llama3.1:8b + nomic-embed-text installed and verified
- Python AI venv (short path) with all approved libraries verified (12/12 checks)
- Node backend deps + Prisma/SQLite verified (6/6 checks)
- React/Vite/Tailwind scaffold builds and boots
- Repo structure, env templates, startup scripts, health endpoints
- Docs: PRD, USER_STORIES, WIREFRAME_INVENTORY, ARCHITECTURE_OVERVIEW, ENVIRONMENT_SETUP
- Details: `PHASE_1_COMPLETION_REPORT.md`

## Phase 2 — Data model, API contract, auth & core backend
1. ERD approval gate: present full schema (Application, Applicant, User, ChecklistItem, Document, Stage, StageHistory, Notification, Message) — incl. review metadata + officer assignment (D-07)
2. `docs/DATA_MODEL.md` + `docs/API_CONTRACT.md` (OpenAPI) finalized
3. JWT auth (register/login), RBAC middleware, per-application isolation
4. Application create/submit + checklist generation + stage machine (2→3 gate)
5. Document upload endpoint (multer, PDF signature check, 10 MB), Document records
6. Seed script (2 applicants, 1 officer, 1 processor, 3 applications)
7. Isolation + validation tests (Supertest)
**Gate:** ERD + API contract + working authed endpoints reviewed.

## Phase 3 — Frontend screens + AI core
1. Screens S1–S11 with four honest states each (wireframe inventory)
2. FastAPI endpoints: document validation pipeline (LangGraph: extract → OCR fallback → backend identity rule → Presidio → LLM structured validation → decision) and copilot (live-state reader + Chroma RAG + citations + refusal + injection guard)
3. Chroma KB seeded (D-12); Message persistence; notifications UI
4. Golden set v1 (6–10 synthetic PDFs, ≥1 scanned); OTel console tracing
**Gate:** vertical slice — requirement → UI → API → data → AI, grounded.

## Phase 4 — Harden, evaluate, present
1. Isolation/negative/authorization tests; AI-service failure + timeout handling
2. RAGAS scoring + eval-gate; ~12 prompt-injection cases (PyRIT)
3. PII masking tests; README + architecture notes; issue↔commit traceability
4. Demo + system-design viva rehearsal
**Gate:** eval + safety results shown; repo walked.

## Milestone risk controls (from PRD §7 + discovery §14)
- Protect the honest MVP; defer Could items first
- Benchmark llama3.1:8b early; pre-agreed fallback qwen2.5:3b/phi3 (D-15)
- OCR via Docling+RapidOCR only (D-14); no second OCR engine
- Keep validation rules (D-11) as constants, calibrated once on the golden set

## Traceability rule
Every requirement → GitHub issue → commits referencing the issue ID (KIT ground rules).
