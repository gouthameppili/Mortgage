# Environment Setup — Haven (BNK-07)

Everything installed and verified on this machine during Phase 1. Follow only the manual steps if reproducing on another machine.

## System (as audited 2026-11-02)
- Windows 11 Pro 26200, AMD64, Intel Core Ultra 7 255H (16 cores), 31.5 GB RAM, 771 GB free (C:)
- **No NVIDIA GPU** — LLM inference runs on CPU (verified working; warm single-token latency ≈ 0.5 s)

## Installed toolchain
| Tool | Version | Location / notes |
|---|---|---|
| Node.js | v26.13.0 (Current line; LTS is v24) | `C:\Program Files\nodejs` — kept, compatible |
| npm | 11.20.0 | ships with Node |
| Git | 2.56.0.windows.4 | `C:\Program Files\Git` |
| Python | 3.13.17 | `C:\Users\GouthamEppili\AppData\Local\Programs\Python\Python313` |
| Ollama | 0.40.13 | `%LOCALAPPDATA%\Programs\Ollama`; auto-starts with Windows |
| llama3.1:8b | 46e0c10c039e (4.9 GB) | `C:\Users\GouthamEppili\.ollama\models` |
| nomic-embed-text | latest (274 MB) | same store |

## Python AI environment (short path — do NOT move it into OneDrive)
- venv: `C:\Users\GouthamEppili\.venvs\haven-ai` (2.08 GB)
- **Why:** torch 2.15 wheel extraction exceeds Windows 260-char MAX_PATH under the OneDrive path; a short local path avoids it and OneDrive sync/lock issues
- Pinned deps: `ai-service/requirements.txt` (236 pins)
- spaCy model: `en_core_web_sm` installed into the venv (Presidio NER)
- HuggingFace cache (Docling layout model): `C:\Users\GouthamEppili\.cache\huggingface`

Recreate elsewhere:
```powershell
python -m venv C:\Users\<you>\.venvs\haven-ai
C:\Users\<you>\.venvs\haven-ai\Scripts\python.exe -m pip install -r ai-service\requirements.txt
C:\Users\<you>\.venvs\haven-ai\Scripts\python.exe -m spacy download en_core_web_sm
```

## npm install-scripts note (npm 11.20)
npm blocks postinstall scripts by default. Approved once in `backend/`:
`npm install-scripts approve "@prisma/client@6.19.3" "@prisma/engines@6.19.3" "bcrypt@6.0.0" "prisma@6.19.3"` then `npm rebuild`.

## Environment variables
| File | Copy from | Key variables |
|---|---|---|
| `.env` (root template) | `.env.example` | ports, storage dirs, Ollama URLs |
| `backend/.env` | `backend/.env.example` | PORT=3000, JWT_SECRET, DATABASE_URL="file:./dev.db", AI_SERVICE_URL, OLLAMA_BASE_URL |
| `ai-service/.env` | `ai-service/.env.example` | AI_SERVICE_PORT=8000, OLLAMA_BASE_URL, model names |
| `frontend/.env` | `frontend/.env.example` | VITE_API_URL=http://localhost:3000/api |

`JWT_SECRET` in `backend/.env` is a dev placeholder — change before any shared use; never commit real secrets.

## Ports (approved, fixed)
| Service | Port | Health endpoint |
|---|---|---|
| Frontend (Vite) | 5173 | `GET /` |
| Node backend | 3000 | `GET /api/health` (checks AI service + Ollama) |
| AI service (FastAPI) | 8000 | `GET /health` (checks Ollama + Chroma dir) |
| Ollama | 11434 | `GET /api/version`, `/api/tags` |

Chroma runs **embedded** inside the AI service — no standalone server, no extra port (D-05).

## Start / Stop & Terminal Order

Ollama must be started **manually**; Haven never launches Ollama automatically.

### 4-Terminal Manual Startup Order:
1. **Terminal 1 (Ollama):** `ollama serve` (verify models with `ollama list` -> `qwen2.5:3b`, `nomic-embed-text`)
2. **Terminal 2 (Backend):** `cd backend && npm run dev` (Port 3000)
3. **Terminal 3 (AI Service):** `cd ai-service && & "C:\Users\GouthamEppili\.venvs\haven-ai\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000`
4. **Terminal 4 (Frontend):** `cd frontend && npm run dev` (Port 5173)

### Background Daemon Script:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\start-all.ps1   # starts all 3, logs in .run/
powershell -ExecutionPolicy Bypass -File scripts\stop-all.ps1
```
Backend CLI connectivity probe: `cd backend; node scripts/checkConnections.js`

## Known gotchas
1. Long OneDrive paths break some Python wheel installs → keep venvs short-path (above)
2. HF symlink warning on Windows is benign (caching degrades gracefully); set `HF_HUB_DISABLE_SYMLINKS_WARNING=1` to silence
3. Docling downloads its layout model on first PDF conversion (~1 min) — expected
4. First llama3.1:8b inference after service start loads 4.9 GB into RAM (~10–15 s); warm calls are fast
5. npm script-approval gate (see above) if you reinstall backend packages
