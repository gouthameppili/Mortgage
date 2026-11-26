# Requirements Decision Log — BNK-07 · Haven

**Status:** DRAFT — for human review. Nothing here is silently resolved; every open item needs a decision.
**Precedence rule applied:** latest PRD revision (`docs/PRD - BNK-07 Mortgage Application Tracker & Document Copilot (5).docx`, v1.0) > BRIEF.html/BRD.md > docs/*.md specs > task brief.
**Source key:** PRD = the docx v1.0 · BRD = BRD.md (mirror: BRIEF.html) · FS = FULLSTACK_SPEC.md · AI = AI_SPEC.md · ENV = .env.example · KIT = README.md · SC = STARTER_CODE.md · TASK = tasking statement

---

## 1. Confirmed requirements

Cross-checked across at least two sources unless noted.

| ID | Requirement | Sources | Notes |
|----|-------------|---------|-------|
| C-01 | Three users: Applicant, Mortgage Officer, Processing Team, with the RBAC split as written in PRD §2 | PRD §2; BRD §3 | Officer/Processor split flagged in PRD as its own proposal — see D-02 |
| C-02 | JWT auth; hashed passwords; backend-enforced permissions; public registration creates Applicants only; officer/processor accounts seeded | PRD US-01; FS §2 | Registration endpoint missing from FS table — see D-06 |
| C-03 | Per-application/per-user isolation on every data route, proven by tests | PRD US-01, US-13; FS §2; BRD §8.1 | |
| C-04 | Application lifecycle: status DRAFT→ACTIVE on submit; ON_HOLD and WITHDRAWN stored but not triggered in MVP | PRD §5, US-02 | |
| C-05 | Five fixed stages: 1 Application Submitted → 2 Document Collection → 3 Document Verification → 4 Valuation Booked → 5 Ready for Bank Assessment; stage 5 ≠ approval | PRD §5; BRD §0.2; TASK | Stage list is a PRD proposal (BRD only named "valuation booked") — see D-03 |
| C-06 | Stage transitions: 1→2 automatic on submission; 2→3 only when all mandatory items SATISFIED; 3→4 on valuation booking; 4→5 on valuation completion; processor-initiated; backend-validated; refused transitions leave state unchanged; StageHistory written on success | PRD §5, US-11 | |
| C-07 | Applicants, officers and the AI cannot trigger stage transitions | PRD US-11 | |
| C-08 | Fixed 5-item checklist (Payslip, Bank Statement, Identity Proof, Address Proof, Purchase Agreement) auto-generated at submission; illustrative, not regulatory | PRD §5; TASK; BRD §5 | |
| C-09 | Checklist item statuses: PENDING, SATISFIED, ACTION_REQUIRED, EXCEPTION; outstanding count visible | PRD US-04 | |
| C-10 | PDF-only upload; wrong file signature and oversize rejected; every upload is a new Document record; latest validated attempt decides item status | PRD US-05 | Size limit unspecified — see D-OPEN-3 |
| C-11 | Re-upload allowed while PENDING/ACTION_REQUIRED/EXCEPTION; SATISFIED locked | PRD §5, US-05 | |
| C-12 | Validation depth: full for Payslip + Bank Statement (classification, identity consistency, period, required fields); type classification + presence checks for the other three | PRD §5; TASK | |
| C-13 | Identity matching done by the backend, payslip + bank statement only | PRD §5 | |
| C-14 | Processing pipeline: PDF validation → text extraction → OCR fallback if needed → backend identity matching → Presidio PII masking → LLM structured validation → backend decision | PRD US-06; TASK | OCR failure ⇒ EXCEPTION (never guess) |
| C-15 | Outcomes ACCEPTED / REJECTED / EXCEPTION; the backend is authoritative; the LLM never writes the DB or advances an application | PRD §5; TASK; AI build checklist | |
| C-16 | Rejection feedback: wrong-type ⇒ REJECTED + ACTION_REQUIRED with expected-document reason; clear name mismatch ⇒ REJECTED; ambiguous/unreadable ⇒ EXCEPTION to officer review; rejection never changes stage | PRD US-07 | |
| C-17 | Status copilot: application answers from live SQLite state; general mortgage answers from Chroma KB with sources; refuses when information is unavailable | PRD US-08; TASK; BRD §5 | |
| C-18 | Copilot prohibitions: never invent status, never predict approval, no underwriting statements, no cross-applicant exposure, resists prompt injection | PRD US-08; TASK; KIT | |
| C-19 | Conversation persists across refresh (Message entity); only recent messages sent as context; DB state fetched per question; history never the source of truth | PRD US-09; TASK | |
| C-20 | Officer dashboard of assigned applications incl. needs-attention flag (any mandatory item ACTION_REQUIRED/EXCEPTION or status ON_HOLD); can inspect checklists, documents, AI results | PRD US-10, §5 | |
| C-21 | Officer exception review: assigned officer only; SATISFIED or ACTION_REQUIRED; mandatory written reason; audit = officer ID + decision + timestamp stored on ChecklistItem (reviewedBy, reviewedAt, reviewReason, reviewDecision) | PRD US-10, §5 | No new entity needed (PRD §5) |
| C-22 | No officer override of a clear AI REJECTED result in the MVP; a manual decision never advances the stage by itself (only counts toward the stage-3 gate) | PRD §5, US-10, §8 | |
| C-23 | In-app notifications on every successful stage transition; unread + mark-as-read | PRD US-12; BRD §5 | Needs a Notification entity — see D-OPEN-6 |
| C-24 | Evals: golden set 6–10 synthetic PDFs (classification accuracy, false-accept rate, false-reject rate, EXCEPTION handling); ~12 prompt-injection cases recorded; tests for isolation, role permissions, manual-review permissions, PII masking, invalid uploads, AI failure/timeout | PRD US-13; AI eval plan | |
| C-25 | Eval-gate: a run scoring below the bar fails; safety metric must be 100% | AI spec; KIT; BRD §9.1 | Numeric targets set after first golden-set run, not guessed (PRD §3) |
| C-26 | Platform bar: LangGraph pipeline with bounded loops/retries; fixed Pydantic shapes at every step; persisted run state; Chroma KB with keyword+meaning search and citations; RAGAS scoring; Presidio masking; OTel tracing of prompt/time/cost; fallback when the model is busy | BRD §9.1; AI spec | |
| C-27 | Architecture: React SPA ↔ Node/Express (owns auth, data, orchestration) ↔ Python FastAPI AI service (LangGraph + tools); React never talks to the AI service directly; Node→AI calls have timeout + fallback | FS §4; AI §architecture note; SC | |
| C-28 | Stack: React+Vite; Node+Express; Zod; pino; Prisma (or Knex/Drizzle); SQLite; Chroma; Ollama local LLM; Docling; RAGAS; Presidio; PyRIT/garak; OpenTelemetry(+OpenLLMetry, optional Jaeger); pytest; Vitest/Supertest/RTL | KIT; AI tool table; FS §5; PRD §7 | SQLite named by PRD/TASK — see D-04 |
| C-29 | Out of scope: underwriting, disbursement, loan approval/rejection + approval predictions, email/SMS, applicant–officer messaging, officer override of clear REJECTED, document authenticity/fraud detection | PRD §8; BRD §6 | |
| C-30 | Stretch (only after MVP solid): predicted time-to-completion; auto-request the specific missing document | BRD §15 | PRD §4 puts auto-request under Won't for this MVP — see D-10 |
| C-31 | Synthetic data only; no real PII; seed script committed; ≥2 applicants, 1 officer, 1 processor, 3 applications at different stages; multiple users so isolation is provable | SEED; PRD §5; KIT | |
| C-32 | Traceability: every requirement → GitHub issue → commits referencing the issue | KIT; PRD §6 | |
| C-33 | Every screen handles empty/loading/error/success; forms show backend validation errors inline | FS §1 | |
| C-34 | Model provider behind an adapter so a hosted API could be swapped in later | AI spec §architecture note | |

## 2. Conflicting requirements

| ID | Conflict | Sources in tension | Status |
|----|----------|--------------------|--------|
| X-01 | **Foundation app.** SC/KIT/BRIEF mandate reusing "your Foundation app (React+Vite SPA, Node/Express, **JWT login/registration/dashboard**, logger, validation, CORS)" — but no such codebase exists in this workspace. The closest (`PROJECT/`) has no JWT/auth/dashboard and is a different domain (insurance claims). Referenced guides `../00_PROGRAM/*.md` are also missing. | SC; KIT; BRIEF vs. actual workspace contents | **UNRESOLVED — D-01** |
| X-02 | **Database.** ENV defaults `DATABASE_URL` to PostgreSQL (SQLite commented out); FS allows "PostgreSQL or SQLite"; PRD §7 fixes "SQLite are enough for the demo"; TASK says SQLite. | ENV; FS §5 vs. PRD §7; TASK | Provisionally **SQLite** (PRD precedence + TASK). Flagged, not silently dropped — D-04 |
| X-03 | **LLM provider.** The existing `PROJECT/AI-AGENT` uses Google Gemini (cloud, paid key); the kit mandates 100% open-source local LLM via Ollama with no paid keys. | PROJECT (existing code) vs. KIT ground rules; AI tool table; ENV | **Ollama** per kit — the Gemini service serves only as a code pattern. D-05 covers adapter details |
| X-04 | **Checklist `items[]` vs. review metadata.** BRD models Checklist as `(applicationId, items[])` while PRD §5 requires per-item review fields (reviewedBy, reviewedAt, reviewReason, reviewDecision). A blob cannot hold auditable review data cleanly. | BRD §10 (DM seed) vs. PRD §5 | Resolve by modelling **ChecklistItem** rows (superset). D-07 |
| X-05 | **Entity list gaps.** BRD seed entities (Application, Applicant, Document, Checklist, Stage, Message) omit StageHistory (PRD US-11) and Notification (PRD US-12), and Application lacks submission fields (property address/type/value, loan amount — PRD US-02) and officer assignment. | BRD §10/DM vs. PRD US-02/US-10/US-11/US-12 | PRD is additive superset; data model must extend. D-07 |
| X-06 | **Registration endpoint.** US-01 requires registration, but the FS §2 endpoint table lists only `POST /api/auth/login`. | PRD US-01 vs. FS §2 | Add `POST /api/auth/register` (applicant only). D-06 |
| X-07 | **Auto-request missing document.** BRD §8.1 lists "Auto-request the specific missing document" as a complexity to handle; BRD §15 lists it as a stretch goal; PRD §4 marks it Won't (Not planned) for this MVP. | BRD §8.1 vs. BRD §15 vs. PRD §4 | Treat as **stretch / out of MVP** (PRD precedence). D-10 |
| X-08 | **Port collision.** `.env.example` sets `CHROMA_URL=http://localhost:8000` **and** `AI_SERVICE_URL=http://localhost:8000`. | ENV | Embed Chroma inside the FastAPI process (no separate port) or reassign ports. D-05 |

## 3. Missing information

| ID | Gap | Where it bites | Source |
|----|-----|----------------|--------|
| M-01 | Confidence thresholds separating ACCEPTED / REJECTED / EXCEPTION | Validation decision logic | PRD §7 (open question) — to calibrate on the golden set |
| M-02 | Required fields and date ranges that make a payslip / bank statement "complete" | LLM validation prompt + backend field checks | PRD §7 (open question) — must be fixed before the validation workflow is built |
| M-03 | Upload size limit value | Upload endpoint + UI copy | PRD US-05 mentions "the size limit" without a number |
| M-04 | Officer-assignment mechanism (when/how an application gets its officer) | Data model + assignment logic | PRD US-10 implies assignment; mechanism undefined |
| M-05 | What exactly the processor must record for valuation booking (3→4) and completion (4→5) | Transition endpoints + UI | PRD §5 says "confirms readiness and records the valuation booking" — fields unspecified |
| M-06 | JWT lifetime / refresh policy | Auth design | Not specified anywhere |
| M-07 | Knowledge-base corpus for Chroma (which documents, how many, what tone) | RAG seeding + evals | Not specified; needed by Day 3 |
| M-08 | Golden-set provenance (how synthetic PDFs are produced; ≥1 scanned-image PDF required) | Evals | PRD §5 mentions one scanned test PDF; generation method open |
| M-09 | Whether the copilot is available to officers/processors or applicants only | Copilot endpoint scoping | PRD stories cover the applicant only |
| M-10 | The `00_PROGRAM` reference guides (reuse guide, tech-stack playbook, 4-day plan) are absent from the workspace | Process alignment | KIT/SC/BRIEF all reference them |

## 4. Proposed decisions requiring human approval

| ID | Decision | Proposal (provisional — needs sign-off) | Rationale / impact |
|----|----------|------------------------------------------|--------------------|
| D-01 | **Foundation strategy** | Build Haven on the `PROJECT/` codebase **patterns** (Express layering, error handling, seed/migrate approach, React structure, FastAPI microservice layout) inside the CapStone folder as a fresh codebase, and **build the JWT auth/RBAC layer new**. If the real Foundation repo exists elsewhere, provide it and we fork that instead. | SC forbids scaffolding "from scratch", but no JWT foundation exists here. Building auth fresh is unavoidable; pattern-reuse keeps the spirit of the rule. |
| D-02 | **Officer/Processor role split** | Adopt PRD §2 as written (officers review assigned EXCEPTIONs; processors do transitions and see all ACTIVE applications). | PRD explicitly flags this as its own proposal needing confirmation. |
| D-03 | **Five-stage model** | Adopt the PRD's five stages and their entry conditions exactly (incl. automatic 1→2). | PRD precedence; BRD only gave one example stage. |
| D-04 | **Database = SQLite** | SQLite file DB via **Prisma** (FS-suggested ORM), migrations + seed committed; `.env` will set `sqlite:./data/haven.db` (deviating from ENV's Postgres default). | PRD §7 + TASK fix SQLite; Prisma keeps the Postgres swap path open. |
| D-05 | **Chroma deployment + ports** | Run Chroma as an **embedded persistent client inside the FastAPI AI service** (no separate server); AI service stays on `:8000`, Node on `:3000`, Ollama on `:11434`. | Resolves X-08 port collision; simplest local setup consistent with "a simple store is fine" (BRD §9.1). |
| D-06 | **Auth surface** | Add `POST /api/auth/register` (creates Applicant only) alongside the FS table; JWT in Authorization header; token expiry **8h** (M-06 proposal). | Closes FS gap; single-session MVP; refresh tokens out of scope. |
| D-07 | **Data model extensions** | Extend BRD seed entities: `ChecklistItem` table (applicationId, requiredType, status, + review metadata); `StageHistory`; `Notification`; Application gains property fields, officerId, submittedAt; Document gains storagePath, upload attempt metadata, validation outcome/reason; Message gains conversationId + createdAt. ERD in DATA_MODEL.md at P2. | Implements C-04..C-23 fully; resolves X-04/X-05. |
| D-08 | **File uploads** | `multer` on Node; local `uploads/` folder; PDF magic-byte (signature) check + 10 MB limit (M-03 proposal); Node stores files and passes extraction-safe metadata/paths to the AI service. | PRD US-05 needs signature/size checks; kit toolbox lacks an upload library — smallest addition that meets the requirement. |
| D-09 | **Safety tooling** | Use **PyRIT** for the ~a dozen injection prompts (matches AI table); garak only if time permits. | Both listed; pick one to protect the timeline (R-04). |
| D-10 | **Auto-request missing document** | Treat as stretch/out-of-MVP (PRD §4) — notifications cover stage changes only. | Resolves X-07 via PRD precedence. |
| D-11 | **Validation rule proposal (to fix M-01/M-02)** | Propose concrete rules before P3 build, e.g. payslip: employer name, gross/net pay, pay period end within last 35 days, name match vs. application; bank statement: account holder name match, statement period ≥1 full month ending within last 35 days, opening/closing balance present; name-match similarity threshold with confidence bands routed to EXCEPTION. **These are placeholders for human review, then calibration on the golden set.** | PRD demands these be fixed before the workflow is built (M-02). |
| D-12 | **KB corpus (M-07)** | Seed Chroma with 10–20 short synthetic public-domain mortgage-process explainers (stages, why documents are needed, what valuation means, generic timelines). No bank policy fabrication. | Needed for grounded general answers with citations; keeps copilot prohibitions testable. |
| D-13 | **Copilot audience (M-09)** | MVP: applicant-facing only (per PRD stories); officer/processor access deferred. | Smallest scope consistent with PRD; can be revisited. |
| D-14 | **OCR engine (R-03)** | Use Docling with a pip-installable OCR engine (RapidOCR or EasyOCR) rather than system Tesseract, to keep Windows setup friction-free. | PRD requires an OCR fallback including ≥1 scanned test PDF. |
| D-15 | **Ollama model (R-02)** | Start `llama3.1:8b` (ENV default) + `nomic-embed-text`; benchmark Day 3 morning; drop to qwen2.5:3b/phi3 if the machine struggles. | Keeps the kit default with a pre-agreed fallback. |

## Sign-off — APPROVED by project owner (2026-11-02)

| Item | Decision |
|------|----------|
| D-01 Foundation strategy | **Resolved by owner: no Foundation repo exists anywhere — build from scratch.** A fresh Haven codebase is created in `CapStone/` (frontend + backend + AI service). `PROJECT/`, `code-factory/` remain pattern references only. The brief's "reuse your Foundation app" assumption is recorded as void for this build. |
| D-02..D-10, D-13..D-15 | **Approved as proposed** (role split, five stages, SQLite via Prisma, embedded Chroma + ports 3000/8000/11434, register endpoint + 8h JWT, ChecklistItem/StageHistory/Notification entities, multer uploads 10 MB + signature check, PyRIT, stretch items out of MVP, applicant-only copilot, RapidOCR via Docling, llama3.1:8b with fallback). |
| D-11 validation rules | **Approved as working defaults** (payslip: employer, gross/net pay, pay period ≤35 days, name match; bank statement: holder name match, ≥1 full statement period ending ≤35 days, opening/closing balance present; similarity thresholds route ambiguous cases to EXCEPTION). Values to be calibrated on the golden set and re-logged if changed. |
| D-12 KB corpus | **Approved as working default**: 10–20 short synthetic public-domain mortgage-process explainers. |
| M-01..M-09 gaps | **Use report proposals as working defaults**; every assumption stays logged and is re-confirmed at the P1 gate. |
| X-01..X-08 conflicts | Closed per the decisions above; SQLite (X-02), Ollama (X-03), entity extensions (X-04/X-05), register endpoint (X-06), stretch (X-07), embedded Chroma (X-08). X-01 closed as "build from scratch". |

**Consequence for the plan:** Phase 2 (Day 2 equivalent) expands — the auth shell (login/registration screens, JWT service, auth middleware, protected routes, dashboard shell) is now explicit new-build scope and the 4-day plan's "free shell" assumption is dropped; MVP scope is otherwise unchanged.

---

## Phase 3 review closure - APPROVED by project owner (2026-11-03)

Owner rulings on the Phase 3 completion report's deviations (IDs prefixed
P3- to avoid clashing with this log's own D-01..D-15 numbering).

| ID | Item | Owner decision |
|----|------|----------------|
| P3-D-01 | Officer auto-assignment (gap M-04) | **Least-loaded eligible officer assignment approved**, subject to safe failure and concurrency handling. Eligibility is 
ole === "OFFICER" (the User model has no active/eligibility flag; adding one would be an ERD change, deferred). No eligible officer: submission fails safely - full transaction rollback, application stays a retryable DRAFT (409 CONFLICT), no partially submitted state. Concurrency: same-application double submit loses the atomic updateMany({id, status:"DRAFT"}) guard and rolls back with 409; two simultaneous submissions of different applications each commit fully (assignment fairness may momentarily degrade; transactional consistency never does). No new assignment architecture introduced. |
| P3-D-02 | Checklist item description copy | **Existing checklist descriptions accepted** (as written in ackend/src/lib/checklistDefinitions.js). |
| P3-D-03 | Notification title/message copy | **Existing notification copy accepted** (STAGE_CHANGED title "Application status updated"; message 'Your application moved to "<stage label>".'). |
| P3-D-04 | INTERNAL_ERROR 500 code | **Approved: INTERNAL_ERROR added to the OpenAPI ApiError code enum** (CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml). Error response envelope unchanged; no other schemas or endpoint behaviour changed. |
| P3-D-05 | StageHistory ordering | **Newest-first ordering accepted** (orderBy changedAt desc, then 
ewStage.sequenceOrder desc). |
| P3-D-06 | Test-DB stage seeding | **Idempotent test database stage seeding accepted** (ensureStages() in ackend/test/helpers.js, mirroring scripts/seed.js, which owns the canonical dev seed). |
| - | Submission StageHistory clarification | Submission records exactly two StageHistory events inside the single submission transaction: (1) 
ull -> APPLICATION_SUBMITTED - the formal act of submission (LLD copy); (2) APPLICATION_SUBMITTED -> DOCUMENT_COLLECTION - the approved automatic 1+2 stage entry from the five-stage model. Both carry changedBy = applicantId. Processor transitions always produce exactly one event. The five-stage model has no DRAFT stage - DRAFT is an unrecorded pre-workflow state. |

---

## Phase 8 dataset closure — APPROVED by project owner (2026-11-03)

Owner rulings on Phase 8 synthetic dataset completion, golden-test traceability, and architecture consistency.

| ID | Item | Owner decision |
|----|------|----------------|
| P8-D-01 | GTC-013 Rejected document override | **Approved: Reuse rejected result from GTC-004** (`HVA-003/bank-statement.pdf`). GTC-013 starts from the established REJECTED result; officer attempt to override REJECTED to SATISFIED via review API returns **HTTP 403 Forbidden**, leaving the item REJECTED. AI validation is not rerun. `variants/identity-proof-mismatch.pdf` is retained as an unexecuted diagnostic fixture in `variants/`, not as a canonical golden test. |
| P8-D-02 | GTC-015 AI timeout lifecycle | **Approved lifecycle: Document remains PENDING while bounded retries execute.** If retries or the overall processing budget expire, transition to **EXCEPTION**. EXCEPTION is eligible for Officer review with a mandatory written reason. **Mandatory Invariant:** Timeout must **NEVER** produce SATISFIED. Approved configuration: 120s LLM timeout, maximum 2 attempts, 300s overall processing budget (test overrides permitted). |
| P8-D-03 | Mandatory payslip fields (Clarification) | **Approved: Exactly six mandatory core fields:** (1) Employee name, (2) Employer name, (3) Salary period or pay date, (4) Gross earnings, (5) Total deductions, (6) Net salary payable. Optional breakdown fields: Basic Pay, HRA, Special Allowance, Employee PF, Professional Tax, TDS. Where present, breakdown fields are utilized for reconciliation; missing optional breakdown fields do not independently cause rejection. Core arithmetic: Gross Earnings - Total Deductions = Net Salary. Recorded as an explicit owner clarification, not a claim that all six were enumerated in the original PRD. |
| P8-D-04 | Bank statement validation | **Approved: Maximum freshness of 35 days under D-11.** No minimum statement duration of 28, 30, 60 or 90 days (do not infer duration from HVA-001 fixture). Validate required account info, transaction completeness, and running-balance reconciliation ($Opening + Credits - Debits = Closing$) without extra financial thresholds. |
| P8-D-05 | Deterministic identity matching | **Approved normalization rules for payslips and bank statements:** Trim leading and trailing whitespace, collapse repeated internal spaces, compare case-insensitively, preserve punctuation, preserve honorifics. **No comma-flip transformation.** No fuzzy matching or arbitrary similarity thresholds. Identity proof remains excluded from cross-document identity matching. |
| P8-D-06 | Persistence architecture & boundary | **Approved: Python AI service -> structured JSON observations -> Node validation & business rules -> Prisma ORM 6 -> SQLite.** AI returns extracted fields, evidence, and validation findings. Node determines final outcomes and status mappings. Prisma ORM 6 is used exclusively by Node for persistence (transactions for atomic state updates). AI service has no database credentials or direct database access. Approved ERD and Prisma schema remain completely unchanged. |

### Phase 8 ruling implementation traceability (Phase 4 audit, 2026-11-03)

All six rulings were audited against the actual code and implemented/corrected
as follows (details and verification in
haven-mortgage-capstone/docs/PHASE_4_IMPLEMENTATION_AUDIT_REPORT.md):

- P8-D-01 -> implemented: officer override attempt on a REJECTED result
  (latest document REJECTED / item ACTION_REQUIRED) returns 403 FORBIDDEN;
  state unchanged; no AI rerun; variants/identity-proof-mismatch.pdf
  confirmed retained as an unexecuted diagnostic fixture.
- P8-D-02 -> verified compliant (120 s / 2 attempts / 300 s; PENDING during
  retries; EXCEPTION only on exhaustion; never SATISFIED).
- P8-D-03 -> implemented: exactly six mandatory payslip items (period-or-pay-
  date), optional breakdown reconciliation, core arithmetic enforced.
- P8-D-04 -> implemented: the interim >=28-day span interpretation was
  REMOVED; 35-day freshness only.
- P8-D-05 -> implemented: normalization is trim/collapse-space/case-fold
  only; the interim comma-flip and honorific-stripping were REMOVED.
- P8-D-06 -> verified + strengthened: the backend now validates the AI
  observation shape (mirrored TechnicalStatus enum) before use.

### Phase 8 Formal Product Owner Sign-Off (2026-11-03)

- **Decision:** APPROVED
- **Scope:** Synthetic dataset, canonical manifest, 15 golden-test specifications, and QA closure reports.
- **Acceptance Boundary:** Phase 8 data preparation and QA deliverables accepted. Does not constitute approval of Phase 4/5/7 implementations, nor live test execution.
- **Directives:**
  1. Freeze and preserve approved Phase 8 dataset and golden-test specifications.
  2. Keep Phase 9 paused until prerequisite phases receive individual acceptance decisions.
  3. Use approved golden-test cases and expected outcomes as canonical evaluation baseline.
