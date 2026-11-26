# Phase 1 Completion Report — Haven (BNK-07)

**Date:** 2026-11-02 · **Scope:** environment setup, project scaffold, requirements finalization. No business functionality implemented (per phase rules).

Statuses used: **INSTALLED** (present) · **VERIFIED** (meaningful test executed and passed) · **PARTIALLY VERIFIED** (works, with noted limitations) · **FAILED** · **MANUAL ACTION REQUIRED**.

---

## 1. System specifications
| Item | Value |
|---|---|
| OS | Windows 11 Pro 10.0.26200 (build 26200), AMD64 |
| CPU | Intel Core Ultra 7 255H — 16 cores / 16 threads |
| RAM | 31.5 GB total (~11.6 GB free at audit) |
| Disk | C: 771 GB free (180 GB used) |
| GPU | **None** (Intel integrated only, 2 GB shared) → LLM inference is CPU-only |

**Hardware sufficiency:** llama3.1:8b (Q4, 4.9 GB) runs on CPU within RAM limits. Verified: cold-load ≈ 10–14 s, warm ≈ 0.5 s for short answers. Acceptable for the 4-day demo scope; no model substitution required.

## 2. Installed software and exact versions
| Software | Version | Status |
|---|---|---|
| Node.js | v26.13.0 | VERIFIED (kept; Current line, not LTS — documented deviation, fully compatible) |
| npm | 11.20.0 | VERIFIED |
| Git | 2.56.0.windows.4 | VERIFIED (pre-existing) |
| Python | 3.13.17 | VERIFIED (pre-existing) |
| pip (venv) | 26.2.2 | VERIFIED |
| Ollama | 0.40.13 | VERIFIED (installed this phase via winget) |
| Prisma CLI | 6.19.3 | VERIFIED |
| Vite | 8.x (builds in 221–364 ms) | VERIFIED |
| FastAPI | 0.162.0 | VERIFIED |
| Uvicorn | 0.54.0 | VERIFIED |
| Pydantic | 2.14.2 | VERIFIED |
| LangChain | 1.4.7 (+ community 0.4.2, ollama 1.1.0, core 1.7.3) | VERIFIED |
| LangGraph | 1.2.19 | VERIFIED |
| ChromaDB | 1.5.9 | VERIFIED |
| Docling | 2.145.0 | VERIFIED |
| RapidOCR | 3.10.0 (docling's bundled backend) | VERIFIED |
| Presidio analyzer/anonymizer | 2.2.366 | VERIFIED |
| spaCy | 3.8.18 + en_core_web_sm | VERIFIED |
| PyRIT | 1.1.0 | VERIFIED (imports) |
| onnxruntime | 1.31.1 | VERIFIED (shared by Chroma/Presidio/RapidOCR) |
| torch (CPU) | 2.15.0 | VERIFIED (Docling dependency) |
| fpdf2 | (see requirements.txt) | VERIFIED (synthetic test PDFs) |
| express / prisma / @prisma/client / jsonwebtoken / bcrypt / multer / zod / pino / pino-http / cors / dotenv | see `backend/package.json` | VERIFIED |
| react / react-dom / react-router-dom / axios / lucide-react / tailwindcss@4 / @tailwindcss/vite | see `frontend/package.json` | VERIFIED |

**Deliberately NOT installed:** RAGAS (deferred to Phase 4 evals — not in this phase's approved list), standalone Chroma server (embedded mode approved, D-05), a second OCR engine (RapidOCR only, D-14), sentence-transformers (Ollama embeddings per D-15).

## 3. Python dependencies
Full pinned set: `ai-service/requirements.txt` (236 entries, exported from the verified venv).
Venv: `C:\Users\GouthamEppili\.venvs\haven-ai` (2.08 GB) — **short path by design** (see §11).

## 4. Node dependencies
- `backend/package.json` — express 5, prisma + @prisma/client 6.19.3, jsonwebtoken, bcrypt 6 (native binding verified), multer 2, zod 4, pino + pino-http, cors, dotenv; dev: vitest, supertest, pino-pretty
- `frontend/package.json` — react 19, react-router-dom 7, axios, lucide-react, tailwindcss 4 + @tailwindcss/vite, vite 8

## 5. Ollama model status
| Model | ID | Size | Status |
|---|---|---|---|
| llama3.1:8b | 46e0c10c039e | 4.9 GB | VERIFIED — listed, HTTP inference OK (CPU) |
| nomic-embed-text | latest | 274 MB | INSTALLED (approved embedding model for Phase 3 Chroma KB) |

API: `http://127.0.0.1:11434` — `/api/version`, `/api/tags`, `/api/generate` all verified.

## 6. Disk usage and model storage
| Item | Size |
|---|---|
| Ollama models (`C:\Users\GouthamEppili\.ollama\models`) | 4.84 GB |
| Python venv (`C:\Users\GouthamEppili\.venvs\haven-ai`) | 2.08 GB |
| Project incl. node_modules (frontend 0.10 + backend 0.34) | 0.45 GB |
| HuggingFace cache (Docling layout model) | 0.16 GB |
| **Total new** | **≈ 7.5 GB** |

## 7. Database configuration
- **SQLite** via Prisma 6.19.3 — `DATABASE_URL="file:./dev.db"` (resolves to `backend/prisma/dev.db`)
- Migration `infra_init` applied (scaffold `InfraCheck` model, clearly marked for replacement by the approved ERD in Phase 2 — no business entities created)
- Prisma Client generated with the classic `prisma-client-js` generator (the new TS-emitting generator was swapped out — see §11)
- **ChromaDB:** embedded persistent client, storage root `storage/chroma/` — write/query/reopen persistence VERIFIED; no standalone server

## 8. Port configuration (approved, unchanged)
| Service | Port | Evidence |
|---|---|---|
| Frontend (Vite) | 5173 | dev server responded; strictPort set |
| Node backend | 3000 | `/api/health` 200 |
| AI service (FastAPI) | 8000 | `/health` 200 |
| Ollama | 11434 | version/tags/generate OK |

## 9. Environment variables required
Templates committed: root `.env.example`, `backend/.env.example`, `ai-service/.env.example`, `frontend/.env.example`. Working `.env` files created locally (git-ignored). Key vars: `PORT`, `JWT_SECRET` (dev placeholder — change before sharing), `JWT_EXPIRES_IN=8h`, `DATABASE_URL`, `AI_SERVICE_URL`, `OLLAMA_BASE_URL`, `LLM_MODEL=llama3.1:8b`, `EMBEDDING_MODEL=nomic-embed-text`, `UPLOAD_DIR/PROCESSED_DIR/CHROMA_DIR` (→ `../storage/*`). **No secrets committed.**

## 10. Verification results (all executed, not assumed)
| # | Check | Result |
|---|---|---|
| 1 | Node + npm | VERIFIED (v26.13.0 / 11.20.0) |
| 2 | Python + venv | VERIFIED (3.13.17, short-path venv) |
| 3 | React app startup | VERIFIED (Vite dev server 200; prod build passes) |
| 4 | Express app startup | VERIFIED (in-process boot + `/api/health`) |
| 5 | FastAPI app startup | VERIFIED (`/health` 200) |
| 6 | SQLite + Prisma connectivity | VERIFIED (create/read/delete round-trip) |
| 7 | Ollama connectivity | VERIFIED (version, tags, health from both Node and Python) |
| 8 | llama3.1:8b inference | VERIFIED (HTTP generate; warm ≈0.5 s, cold ≈10–14 s) |
| 9 | Docling PDF text extraction | VERIFIED (synthetic text PDF → expected strings; latency 39–109 s cold, varies with model load — see §11 note) |
| 10 | RapidOCR fallback | VERIFIED (image-only scanned-style PDF → OCR text recovered) |
| 11 | Presidio detect + anonymize | VERIFIED (PERSON/EMAIL/PHONE/CREDIT_CARD found on synthetic text; anonymized output) |
| 12 | PyRIT imports | PARTIALLY VERIFIED (package + `TextTarget` import OK; older `PromptRequestResponse` path renamed in PyRIT 1.1 — will pin exact API in Phase 4) |
| 13 | LangGraph execution | VERIFIED (2-node StateGraph ran, correct state) |
| 14 | ChromaDB persistent write/retrieval | VERIFIED (upsert + query + reopen count intact) |
| 15 | Cross-service connectivity | VERIFIED (backend health reports AI + Ollama reachable) |

Scripts: `tests/verify_python_env.py` (12/12), `backend/scripts/verify_env.mjs` (6/6), `scripts/verify-all.ps1` orchestrator — **final run: 0 failing steps**. All test data synthetic.

## 11. Failed installations / compatibility issues (honest log)
| Issue | Impact | Resolution |
|---|---|---|
| **Windows MAX_PATH (260) violation** — torch 2.15 wheel has license paths >260 chars; failed when venv sat under the OneDrive path | pip aborted docling install | **Resolved:** venv recreated at `C:\Users\GouthamEppili\.venvs\haven-ai` (short, outside OneDrive). No system/registry changes made |
| **npm 11.20 install-script gate** blocked Prisma + bcrypt postinstall | packages present but uninitialized | **Resolved:** approved the 4 packages (`npm install-scripts approve …`) + `npm rebuild` |
| **Prisma generator mismatch** — new `prisma-client` generator emits TypeScript unusable from CommonJS | Prisma client couldn't be required | **Resolved:** switched to classic `prisma-client-js` generator |
| **Docling 2.145 API rename** (`PdfFormatOptions`→`PdfFormatOption`, moved) | verifier initially failed | **Resolved** in verifier; noted for Phase 3 implementation |
| **PyRIT 1.1 API movement** (`PromptRequestResponse` not at old path) | informational import note | Logged; exact PyRIT APIs pinned during Phase 4 safety work |
| **HF symlink warning** on Windows | caching degrades gracefully | Benign; documented in ENVIRONMENT_SETUP.md |
| **Docling cold-start latency variance** (39–109 s first conversion after load) | affects first-run demo feel | Noted: keep warm-up in demo plan; model cache local to user profile |
| Node v26 is Current, not LTS | none observed | Kept per "prefer existing installations"; revisit if a dependency demands LTS |

## 12. Manual steps still required
**On this machine: none** — everything is installed and verified. For other machines, follow `docs/ENVIRONMENT_SETUP.md` (venv at a short path, npm script approvals, Ollama model pulls).

## 13. Commands to start all services
```powershell
# all services (logs in .run/):
powershell -ExecutionPolicy Bypass -File scripts\start-all.ps1
# stop:
powershell -ExecutionPolicy Bypass -File scripts\stop-all.ps1
# manual: backend → cd backend; npm run dev · ai → venv python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 · frontend → cd frontend; npm run dev
# full re-verification:
powershell -ExecutionPolicy Bypass -File scripts\verify-all.ps1
```

## 14. Phase 2 readiness assessment
**READY.** Infrastructure, tooling, ports, health checks, env templates and documentation are in place and verified. Phase 2 can start immediately with: ERD approval gate (D-07 entity set), API contract, JWT auth/RBAC, application lifecycle + stage machine, uploads, and seed data. Known watch-items carried into Phase 2/3: Docling API naming (2.145), PyRIT 1.1 API surface, LLM warm-up timing in demos, and golden-set PDF generation (fpdf2 available).
