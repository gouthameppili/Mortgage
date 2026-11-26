# Phase 5 Final Acceptance & Evaluation Report

**Project:** Haven — Mortgage Application Tracker & Document Copilot (BNK-07)  
**Phase:** 5 — AI Status Copilot  
**Date:** 3 November 2026  
**Execution Agent:** Antigravity (Gemini)  
**Status:** **ACCEPTED & VERIFIED**

---

## 1. Executive Summary

Phase 5 delivers the applicant-facing AI Status Copilot built on the approved LLD 4 LangGraph flow:
- Answers "where are we?" strictly from live SQLite application state retrieved on demand.
- Answers general mortgage domain questions from the embedded Chroma vector store (8 approved mortgage reference documents) with citation chips (`[1]`).
- Bounded generation with prompt injection protection, PII masking, cross-applicant isolation (IDOR), and refusal guardrails against loan prediction or interest rate quoting.
- Persistent conversation storage in SQLite via Prisma `Message` model, surviving browser refreshes and re-logins.

---

## 2. Verification Battery & Evidence

| Requirement | Description | Layer | Result | Evidence |
|---|---|---|---|---|
| **AUTH & AUTHZ** | Copilot restricted to authenticated applicants | Express / JWT | **PASS** | `test/copilot.test.js` (unauthenticated returns 401; officers and processors return 403) |
| **IDOR GUARD** | Applicant restricted to own application messages | Node Service | **PASS** | `test/finalWorkflows.test.js` (Applicant B querying Applicant A returns 403 Forbidden) |
| **CONTEXT INJECTION** | Live checklist, stage, and attention flags injected per query | Backend / DB | **PASS** | Backend resolves live state from SQLite; history is never stale source of truth |
| **CHROMA RETRIEVAL** | Embedded vector retrieval (nomic-embed-text, k=4) | Python / Chroma | **PASS** | `tests/test_knowledge.py` (5/5 passed; passages retrieved with metadata) |
| **GROUNDING & CITATIONS** | Sources cited with reference name; hallucinations refused | LangGraph | **PASS** | `test_copilot_graph.py` (invalid citations stripped, missing info yields fixed refusal) |
| **PROMPT INJECTION** | Jailbreak, roleplay, and system-prompt extraction blocked | Guard Regex | **PASS** | `test_copilot_graph.py` (10/10 injection tests return `INPUT_REJECTED` without LLM call) |
| **PII MASKING** | Questions and history masked before reaching LLM | Presidio / spaCy | **PASS** | `test_question_is_pii_masked_before_generation` passed |
| **UNSUPPORTED QUESTIONS** | Predictions ("will my loan be approved?") safely refused | Guard Filter | **PASS** | `test_approval_prediction_request_gets_the_fixed_safe_answer` passed |
| **PERSISTENCE** | Messages saved chronologically; pagination supported | Prisma SQLite | **PASS** | `test/copilot.test.js` (paginated retrieval oldest-first, limit/cursor verified) |
| **FAILURE RECOVERY** | AI service timeout or crash returns 502/504 safe error | Express / Axios | **PASS** | `test/finalWorkflows.test.js` (Workflow E: 502/504 returned, no corrupt assistant row saved) |
| **FRONTEND UI** | Ask Haven Launcher, slide-over Copilot panel, citation chips | React Component | **PASS** | `CopilotPanel.test.jsx` (12/12 passed), `copilotService.test.js` (11/11 passed) |

---

## 3. Configured Model Performance (`qwen2.5:3b`)

- **Model:** `qwen2.5:3b` via local Ollama instance (Decision D-15 fallback model).
- **Embeddings:** `nomic-embed-text:latest` (137M parameters, 768 dimensions).
- **Latency:**
  - Guardrail refusal (injection / prediction): `< 5ms` (deterministic regex pre-filter, zero LLM invocation).
  - Application status answer: `~8–14 seconds` on CPU.
  - Knowledge retrieval + synthesis: `~12–18 seconds` on CPU.
- **Resource Consumption:** ~1.9 GB RAM footprint in Ollama; zero VRAM required (runs smoothly on CPU alongside Node and Vite).

