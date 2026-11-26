# Haven — Mortgage Application Tracker & Document Copilot (BNK-07)

**Domain:** Banking / Mortgage Lending  
**Architecture:** Full-stack React + Node/Express (Prisma + SQLite) + Python FastAPI (LangGraph + Presidio + Docling + Chroma + Ollama)  
**Governance & Authority:** Authoritative Governance Framework (Phases 0–9 Complete & Verified; Phase 8 Frozen Dataset Preserved).

---

## 1. System Overview

Haven is an enterprise mortgage tracking and document intelligence platform supporting three distinct personas:
1. **Applicant:** Registers, creates applications, uploads mandatory PDFs, views live checklist satisfaction, inspects validation feedback, and interacts with the AI Status Copilot.
2. **Mortgage Officer:** Inspects assigned application queues, reviews AI-flagged validation `EXCEPTION` items, resolves exceptions with mandatory justification, and monitors immutable audit logs.
3. **Processing Team:** Verifies document readiness, evaluates stage gates, and advances applications through the five mortgage lifecycle stages:
   - `APPLICATION_SUBMITTED`
   - `DOCUMENT_COLLECTION`
   - `DOCUMENT_VERIFICATION`
   - `VALUATION_BOOKED`
   - `READY_FOR_BANK_ASSESSMENT` *(Note: Ready for bank assessment represents readiness for underwriting evaluation, not automatic loan approval).*

---

## 2. Architecture & Service Topology

```
┌─────────────────────────┐          ┌─────────────────────────┐          ┌─────────────────────────┐
│     React 19 SPA        │          │   Node / Express API    │          │  FastAPI AI Service     │
│       (Port 5173)       │  HTTP    │       (Port 3000)       │  HTTP    │       (Port 8000)       │
│  Tailwind v4 / Lucide   │ ───────> │  Prisma ORM / SQLite    │ ───────> │  LangGraph Pipeline     │
│  3-Role Unified Portals │   JSON   │  JWT Auth / Server RBAC │   JSON   │  Presidio PII Masking   │
│  Grounded Copilot Modal │          │  Deterministic Matching │          │  Docling OCR + Chroma   │
└─────────────────────────┘          └─────────────────────────┘          │  Ollama (qwen2.5:3b)    │
                                                                          └─────────────────────────┘
```

- **Backend Authority:** The Node backend owns authentication, server-side RBAC, deterministic identity matching, application state transitions, and database persistence.
- **AI Advisory Boundary:** The Python AI service operates statelessly without direct database access. LLM outputs are structured observations; the backend validates and applies all business decisions.
- **Fail-Safe Invariant:** AI technical failures or timeouts deterministically yield `EXCEPTION` status and can never transition an item to `SATISFIED`.

---

## 3. Technology Stack

- **Frontend:** React 19.2, Vite 8.3, Tailwind CSS v4.1, React Router DOM 7.9, Lucide React, Vitest.
- **Backend:** Node.js v26 / Express 5, Prisma ORM 6.19, SQLite, Supertest, Vitest, Zod validation.
- **AI Service:** Python 3.13, FastAPI, Uvicorn, LangGraph, LangChain, Microsoft Presidio, spaCy `en_core_web_sm`, Docling, RapidOCR fallback, ChromaDB vector store.
- **Local LLM:** Ollama running `qwen2.5:3b` (Decision D-15) and `nomic-embed-text`.

---

## 4. Quick Start & Execution

### Prerequisites
- Node.js ≥ 20.x, npm ≥ 10.x
- Python 3.13 virtual environment (`C:\Users\GouthamEppili\.venvs\haven-ai`)
- Ollama running with `qwen2.5:3b` and `nomic-embed-text` (`ollama serve`)

### One-Command Start
```powershell
powershell -ExecutionPolicy Bypass -File scripts\start-all.ps1
```

### Manual Service Startup (4 Terminals)

Haven requires services to be started in the following order. Ollama must be started manually first; Haven does NOT start Ollama automatically as a subprocess:

**Terminal 1 — Local LLM Server (Ollama):**
```powershell
ollama serve
# Verify models are downloaded:
# ollama list (ensures qwen2.5:3b and nomic-embed-text exist)
```
*Note: If Ollama is not running, the application and backend remain fully operational. Copilot will safely display: "AI service is unavailable. Please start Ollama and try again."*

**Terminal 2 — Node Backend:**
```powershell
cd backend
npm run dev
# Backend runs at http://127.0.0.1:3000
```

**Terminal 3 — AI Service:**
```powershell
cd ai-service
& "C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
# AI Service runs at http://127.0.0.1:8000
```

**Terminal 4 — Frontend SPA:**
```powershell
cd frontend
npm run dev
# Frontend runs at http://localhost:5173
```
```powershell
cd frontend
npm run dev
# Frontend runs at http://localhost:5173
```

---

## 5. Seed Accounts & Multi-Role Credentials

The database comes pre-seeded with test users across all three roles (all passwords: `haven1234`):

| Role | Name | Email | Primary Responsibilities |
|---|---|---|---|
| **APPLICANT** | Arjun Mehta | `arjun.mehta@haven.example.invalid` | View active application HVA-001, tracker, copilot |
| **APPLICANT** | Priya Nair | `priya.nair@haven.example.invalid` | Application HVA-002 (Collection phase) |
| **APPLICANT** | Karthik Reddy | `karthik.reddy@haven.example.invalid` | Application HVA-003 (Document action required) |
| **OFFICER** | Neha Sharma | `neha.sharma@haven.example.invalid` | Review exception queues, inspect documents |
| **OFFICER** | Vikram Rao | `vikram.rao@haven.example.invalid` | Officer review with mandatory justification |
| **PROCESSOR** | Ananya Iyer | `ananya.iyer@haven.example.invalid` | Verify stage gates, advance application lifecycle |

---

## 6. Automated Test Suites & Verification

### Complete Regression Verification
```powershell
# 1. Backend Integration & Unit Suites (224 tests)
cd backend
npx vitest run

# 2. Frontend Component & Render Suites (76 tests)
cd ../frontend
npm test

# 3. AI Service LangGraph, Router & Knowledge Suites (34 tests)
cd ../ai-service
& "C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe" -m pytest tests/test_copilot_graph.py tests/test_copilot_router.py tests/test_knowledge.py -v
```

**Total Automated Coverage:** 334 tests executed across all 3 services, **334 passed (100% pass rate)**.

---

## 7. Key Project Documentation

- **Final Handover Report:** `docs/FINAL_PROJECT_HANDOVER_REPORT.md`
- **End-to-End Demo Guide:** `docs/END_TO_END_DEMO_GUIDE.md`
- **Final Test & Regression Report:** `docs/FINAL_TEST_AND_REGRESSION_REPORT.md`
- **Phase 4 Final Acceptance Report:** `docs/PHASE_4_FINAL_ACCEPTANCE_REPORT.md`
- **Phase 5 Copilot Completion Report:** `docs/PHASE_5_COPILOT_COMPLETION_REPORT.md`
- **Requirements Decision Log:** `docs/REQUIREMENTS_DECISION_LOG.md`
- **Architecture Overview:** `docs/ARCHITECTURE_OVERVIEW.md`
