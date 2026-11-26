# Phase 5 Design Compliance Report — React Frontend vs. Approved Design Artifacts (Haven / BNK-07)

**Date:** 2026-11-03 · **Scope:** Review only. No code, mock data, backend, AI service, ERD, OpenAPI or design document was modified.

## 1. Files and directories inspected (actual paths)

| Artifact | Actual path | Inspection result |
|---|---|---|
| Wireframes | `CapStone/CAP-DOCS/WIREFRAMES/LOWFIDELITY.png`, `.../HIGHFIDELITY.png` | **Could not be inspected visually.** The review environment's model has no image-input capability; the file read returns "Cannot read image". This limitation is explicitly recorded; comparisons below use the approved textual contracts instead, and every purely visual element is marked unverified. |
| Data modelling (ERD) | `CapStone/CAP-DOCS/DATAMODELING/Loan Application Review Workflow-2026-11-02-174648.svg` (folder is `DATAMODELING` — there is no `CAP-DOCS/ERD/`) | Entity/relationship structure extracted from the SVG's element IDs (labels are rendered as vector paths, not text): 9 entities — `User, Applicant, Stage, Application, StageHistory, ChecklistItem, Document, Message, Notification` — with relations User–Applicant, User–Application (×2: owner, officer), Stage–Application, Application–StageHistory/Notification/Message/ChecklistItem, User–StageHistory/Notification/Message/ChecklistItem, ChecklistItem–Document (×2: uploads, review document). |
| Implemented ERD | `haven-mortgage-capstone/backend/prisma/schema.prisma` (read-only reference) | Matches the ERD entity/relationship set 1:1 (documented additive fields: ChecklistItem timestamps; enums taken from the OpenAPI contract). |
| HLD / LLDs | `CapStone/CAP-DOCS/SYSTEM DESIGN/HLD.svg`, `LLD 1 – Applicant Workflow.svg`, `LLD 2 – Mortgage Officer Workflow.svg`, `LLD 3 – Processing Team Workflow.svg`, `LLD 4 – Copilot Workflow.svg` (+ `.pdf` twins) | Text content extracted from all four LLD SVGs; flows compared step by step. |
| API contract | `CapStone/CAP-DOCS/OPENAPI/bnk-07-openapi-v1.yaml` (945 lines, read in full) | Source of truth for paths, schemas, enums, error codes. |
| Screen inventory contract | `haven-mortgage-capstone/docs/WIREFRAME_INVENTORY.md` | Used as the textual screen contract (S1–S11 + state matrix + BR-01 copy rule). |
| Requirements | `CapStone/docs/PRD.md` (approved restatement), `CapStone/docs/DISCOVERY_REPORT.md`, `CapStone/docs/REQUIREMENTS_DECISION_LOG.md` (incl. Phase 3 closure P3-D-01…P3-D-06) | Business rules BR-01…BR-25. |
| Phase 5 report under review | `haven-mortgage-capstone/docs/PHASE_5_COMPLETION_REPORT.md` | Claims cross-checked against source. |
| Frontend implementation | `haven-mortgage-capstone/frontend/src/**` (all pages, components, services, mock layer, constants, utils, contexts), `frontend/package.json`, `frontend/vitest.config.mjs`, `frontend/test/setup.js`, `frontend/src/App.render.test.jsx`, `frontend/src/services/__tests__/workflow.test.js`, `frontend/src/pages/auth/__tests__/LoginPage.test.jsx`, `frontend/src/components/__tests__/StageTracker.test.jsx` | Reviewed for contract fidelity; targeted searches run for enum strings, status leakage and response shapes. |

## 2. Wireframe-to-screen comparison

> **Method note:** the two PNG wireframes are not visually inspectable in this environment (no image support). Each row is verified against the approved *textual* contracts: WIREFRAME_INVENTORY.md (the stated contract for what exists, incl. the four-state matrix), the LLD flow steps, and PRD acceptance criteria. Elements that exist only in the PNG drawings are marked **[unverified — PNG]**.

| # | Screen (inventory) | Route | Implemented elements (verified vs. textual contract) | Missing / different |
|---|---|---|---|---|
| S1 | Login | `/login` | Email + password with inline validation errors; password visibility toggle; loading and 401 error states; link to register; demo-session panel clearly labelled "mock session — not real authentication" | Exact layout/branding of the PNG **[unverified — PNG]**; demo-account panel is additive (I-03) |
| S2 | Register | `/register` | Name/email/password; applicant-only note ("public registration creates Applicant accounts only"); success → auto sign-in → redirect; 400/409 error mapping | Contract-optional `phone`, `dateOfBirth`, `address` fields omitted (M-04); PNG layout **[unverified]** |
| S3 | My Applications | `/app` | List with ID, property, stage, status badge, outstanding count, needs-attention flag, last-updated; empty state with "New application" CTA; loading skeletons; error + retry; DRAFT rows resumable | Create/submit is a dedicated page rather than an inline form (M-01); PNG layout **[unverified]** |
| — | Create/submit | `/app/applications/new` | All four PRD fields (property address, property type, estimated value, requested loan amount); client validation + backend-style details mapping; "Save as draft" and "Save & submit"; paise conversion at the boundary; explainer of submission effects | Matches LLD 1 steps 6–18 (two-step POST /applications → POST /submit). Separate page layout differs from a possibly-inline wireframe form **[unverified — PNG]** (M-01) |
| — | Submission confirmation | `/app/applications/:id/submitted` | Success state with tracker, "5 mandatory items, all PENDING", CTAs | Matches LLD 1 step 17 ("Submission confirmation + checklist") |
| S4 | Tracker & checklist | `/app/applications/:id` | 5-stage tracker with current stage marked (`aria-current`); status badge; checklist of 5 items with PENDING/SATISFIED/ACTION_REQUIRED/EXCEPTION chips; outstanding count; needs-attention flag; stage-history tab (newest first, changedBy); BR-01 disclaimer at stage 5 | PNG visual arrangement **[unverified]**; tabs are an additive navigation device (I-04) |
| S5 | Upload & validation | (same page) | Per-item PDF picker with file name + size display; simulated upload progress; outcome panel (ACCEPTED/REJECTED/EXCEPTION) with reason text; attempt history per item; re-upload allowed for PENDING/ACTION_REQUIRED/EXCEPTION, SATISFIED locked; non-PDF/oversize rejections (415/413) | Drag-and-drop affordance **[unverified — PNG]**; outcome simulation heuristics are a labelled demo device (I-02) |
| S6 | Status Copilot | tab on tracker | Clearly-labelled disabled placeholder panel explaining the copilot is a later phase | Functional chat intentionally absent — mandated by the Phase 5 boundary (I-01) |
| S7 | Notifications | `/app/notifications` | List with unread indicator ("New" chip + highlighted card); mark-as-read per item; "mark all as read"; empty state; header/sidebar unread badge | "Mark all as read" is additive convenience (M-05); PNG layout **[unverified]** |
| S8 | Officer queue | `/officer` | Table with application ID, applicant name, stage, status, outstanding count, needs-attention flag; empty state; loading/error states; all rows assigned to the signed-in officer | "Needs attention only" filter + text search are additive (I-05); PNG layout **[unverified]** |
| S9 | Officer detail | `/officer/applications/:id` | Checklist + per-item documents + AI validation results (result badge + reason); applicant & application info; stage tracker (read-only); EXCEPTION review panel with decision (SATISFIED/ACTION_REQUIRED) + mandatory reason + confirm dialog; audit record display (reviewer, decision, reason, timestamp); "Rejected cannot be overridden" notice; explicit note that transitions belong to the processor | PNG layout **[unverified]**; binary document viewing not implemented — metadata only (M-06) |
| S10 | Processor worklist | `/processor` | ACTIVE applications with stage, status, outstanding, next-action hint; empty/loading/error states | Next-action hint column is additive (I-05); PNG layout **[unverified]** |
| — | Processor detail + transitions | `/processor/applications/:id` | Current stage + stage history; checklist summary (read-only); transition panel enforcing exactly the approved transitions; gate feedback listing blocking items; valuation-date input for 3→4 and completion-date input for 4→5 (both contract-required); confirm dialog; success feedback (history + notification recorded); refusal feedback (structured error, state unchanged); no arbitrary skipping | Matches LLD 3 steps 6–27 incl. both alt branches; PNG layout **[unverified]** |
| S11 | App shell / nav | all | Role-aware sidebar, header with page title + user profile area, auth state, logout; responsive drawer below `lg`; demo banner | PNG styling **[unverified]**; demo banner + demo tools are additive (I-03) |

**Four-state matrix:** every screen implements empty/loading/error/success per the inventory contract — verified in `App.render.test.jsx` (empty list, empty notifications, blocked queue, skeletons, ErrorState with retry, success renders).

## 3. ERD and API contract consistency findings

**Entity/field alignment (mock store ↔ ERD ↔ OpenAPI):**

1. **Response schemas match the contract.** `Application`, `ApplicationSummary` (adds exactly `applicantName`, `outstandingMandatoryCount`, `needsAttention`), `ApplicationDetail` (adds `checklist`), `OfficerApplicationDetail` (adds `documents`), `ChecklistItem` (all 17 contract fields incl. review metadata), `Document`, `DocumentUploadResponse` (`document`, `checklistItem`, `message`), `StageHistory`, `StageTransitionResponse` (`application`, `stageHistory`, `notification`), `Notification`, `NotificationList`, `AuthResponse` (`token`, `tokenType: "Bearer"`, `user`), `User`, and the `ApiError` envelope (`error.code/message/details/requestId`) are all reproduced with the contract's exact field names.
2. **Money fields** are paise integers in the mock payloads (`estimatedPropertyValuePaise`, `requestedLoanAmountPaise`), matching the contract; the UI accepts rupees and converts at the boundary (disclosed in the form hint).
3. **`officerId` leaks into Application responses (M-02).** The OpenAPI `Application` schema has no officer field (the ERD stores it internally as `Application.assignedOfficerId`). `applicationService.toSummary()` spreads the internal record, so mock responses carry `officerId`. Not a wire violation (the schema does not set `additionalProperties: false`), but the mock serializer should strip internal fields before the real integration to keep responses contract-exact. UI logic does not depend on it.
4. **ID formats differ from the real backend (I-06).** Mock IDs are the approved synthetic identifiers (`HVA-001`, `DOC-HVA001-PAYSLIP-001`, `STF-OFF-001`); the ERD/backend uses `uuid()`. Type-compatible (`string`), display-friendly, and explicitly sanctioned by the phase instructions ("use existing synthetic identifiers where practical").
5. **ERD relationship fidelity in the mock:** one User↔Applicant per applicant, Application→applicant + assigned officer, Application→5 ChecklistItems→Documents (multiple attempts), StageHistory with nullable `previousStage`, Notification with `recipientUserId`, all represented exactly.
6. **Pagination** `{items,page,pageSize,total}` implemented in all list endpoints (page/pageSize parameters accepted as in the contract).

**Investigated reported gaps:**

- **`propertyType` APARTMENT default (valid — I-07).** The OpenAPI `PropertyType` enum and the ERD's `PropertyType` enum both include `APARTMENT`; the synthetic dataset (`haven_synthetic_dataset/master/applications.json`) does not specify a property type for any HVA record. Choosing `APARTMENT` for the "Unit SYN-00x, Sample Property Enclave" fixtures is therefore a valid enum value, not an invented one; it is documented as a presentation-only default in the Phase 5 report. No contract/ERD/PRD statement contradicts it.
- **HVA-005 seeded officer-review audit (valid — I-08).** The seed shows PURCHASE_AGREEMENT with latest-document result `EXCEPTION` (ambiguous classification — consistent with BR-10's presence/type check depth and BR-17's "ambiguous ⇒ EXCEPTION"), then an officer review decision `SATISFIED` with mandatory `reviewReason`, `reviewedBy` = the assigned officer (STF-OFF-002), `reviewedDocumentId` = the item's latest document, and `reviewedAt`. This is exactly the BR-18/C-21 path; the review does not advance the stage (BR-19) — the subsequent stage changes are separate processor transitions, chronologically after the review (10-26 → 10-27 → 10-29), so the manual SATISFIED legitimately satisfies the stage-3 gate. The item's `status=SATISFIED` alongside `latestValidationResult=EXCEPTION` is what the contract itself prescribes after a manual acceptance; the UI explains it via the audit panel and an adapted help line rather than pretending the AI accepted it.
- **Terminology (exact match — verified).** Frontend `constants/` and mock data use the approved enum strings verbatim: 5 document types `PAYSLIP, BANK_STATEMENT, IDENTITY_PROOF, ADDRESS_PROOF, PURCHASE_AGREEMENT`; 4 checklist statuses `PENDING, SATISFIED, ACTION_REQUIRED, EXCEPTION`; 5 stages `APPLICATION_SUBMITTED, DOCUMENT_COLLECTION, DOCUMENT_VERIFICATION, VALUATION_BOOKED, READY_FOR_BANK_ASSESSMENT`; plus `DRAFT/ACTIVE/ON_HOLD/WITHDRAWN`, `ACCEPTED/REJECTED/EXCEPTION`, review decisions `SATISFIED/ACTION_REQUIRED`, roles `APPLICANT/OFFICER/PROCESSOR`. Automated searches found **no invented statuses** and no "approved/verified" status leakage; the only "approval" strings are the mandated BR-01 disclaimers.

## 4. Business-rule compliance findings

| Rule | Finding |
|---|---|
| BR-01 (stage 5 ≠ approval) | Compliant — disclaimer rendered on the tracker, the transition panel and the final-state card; verified by test. |
| BR-02 (submit: DRAFT→ACTIVE + 5-item checklist + auto DOCUMENT_COLLECTION) | Compliant — implemented as the two approved StageHistory events (`null→APPLICATION_SUBMITTED`, `→DOCUMENT_COLLECTION`, `changedBy` = applicant), matching the Phase 3 closure note; covered by test. |
| BR-03/04/05 (2→3 all-SATISFIED; 3→4 booking; 4→5 completion) | Compliant — mock service enforces exactly these gates with contract error codes (`MANDATORY_ITEMS_OUTSTANDING`, `VALIDATION_ERROR` for missing dates, `STAGE_TRANSITION_NOT_ALLOWED`); refused transitions verified to change nothing. |
| BR-06 (refused → no change; success → history + unread notification) | Compliant — notification copy uses the approved P3-D-03 strings (`title "Application stage updated"`, message `Your application moved to "<stage label>".`). |
| BR-07/BR-08 (PDF-only, 10 MB, latest attempt decides) | Compliant — 415/413 responses; latest document drives item status; attempt history retained. |
| BR-09 (re-upload while PENDING/ACTION_REQUIRED/EXCEPTION; SATISFIED locked) | Compliant — `CHECKLIST_ITEM_LOCKED` on SATISFIED (tested). |
| BR-16/BR-17 (wrong type → REJECTED + ACTION_REQUIRED with expected-document reason; clear mismatch → REJECTED; ambiguous → EXCEPTION) | Compliant in both mock rules and seeded fixtures (HVA-003 clear mismatch → REJECTED/ACTION_REQUIRED; HVA-004 unreadable scan → EXCEPTION; HVA-006 ambiguity → EXCEPTION). |
| BR-18/C-21 (assigned officer only, mandatory reason, audited) | Compliant — unassigned officer gets 404; empty/whitespace reason → 400; `REVIEW_NOT_ALLOWED`/`STALE_DOCUMENT` guards implemented (tested). |
| BR-19 (no override of clear REJECTED) | Compliant — review endpoint only reachable for EXCEPTION items; REJECTED items render a "cannot be overridden" notice and no review panel (tested). |
| BR-20 (isolation) | Compliant in the mock services (applicant ownership, officer assignment, processor-wide ACTIVE) — presentation-layer guards mirror it; correctly **not** presented as security (server-side authorization remains authoritative, as documented). |
| BR-23 (notifications) | Compliant — created only on processor transitions (not on submission), matching the Phase 3 transaction definition. |
| US-11 "Applicants, officers and the AI cannot trigger a transition" | Compliant — no transition controls exist on applicant/officer screens; mock service rejects non-PROCESSOR callers with 403. |

## 5. Missing, incorrect or unverified elements

- **Unverified (tooling):** every purely visual property of the two PNG wireframes (exact layout, spacing, iconography, colours, component arrangement, whether drag-and-drop is drawn). These cannot be confirmed or denied in this environment.
- **Missing (deliberate, boundary-compliant):** functional copilot (S6) — placeholder only; document binary viewing; real authentication.
- **Missing (minor):** register form's optional phone/dateOfBirth/address fields; no on-screen display of the contract-optional fields anywhere else either.
- **Incorrect (minor):** `officerId` present in mock Application responses (see M-02).
- **Nothing was found that conflicts with the LLDs, ERD, OpenAPI contract or the BR rules.**

## 6. Issue classification

**Critical — violates an approved requirement:** none.

**Major — significant mismatch with an approved design:** none.

**Minor:**
- **M-02** — Mock `Application` responses include the internal `officerId` field; strip it in the mock serializers so payloads are contract-exact.
- **M-01** — Application create/submit is a dedicated page; if the PNG draws it as an inline form/dialog on the dashboard, this is a layout deviation (functionally equivalent, matches LLD 1's flow).
- **M-03** — PNG-only visual aspects (layout, iconography, colours, drag-drop affordance) remain unverified; a human should eyeball both PNGs against the running app.
- **M-04** — Registration omits the contract-optional phone/dateOfBirth/address fields.
- **M-05** — "Mark all as read" performs N sequential mark-read calls (contract has only the single-notification PATCH); acceptable in the mock, worth batching server-side later.
- **M-06** — No document content viewer (the binary endpoint cannot be served by the mock layer); documents are shown as metadata + validation results only.

**Informational:**
- **I-01** — Copilot placeholder panel instead of a functional chat (mandated by the Phase 5 boundary; consistent with LLD 4 being out of scope).
- **I-02** — Upload outcome simulation keyed on file-name heuristics, with an on-screen disclosure that the real decision belongs to the backend/AI pipeline.
- **I-03** — Demo affordances (banner, demo accounts, "Fail the next API call", "Reset demo data") — clearly labelled as mock-only, non-security.
- **I-04** — Tabbed detail pages (Documents & checklist / Stage history / Copilot) as a navigation device over the wireframe content.
- **I-05** — Additive officer queue filter/search and processor "next action" column.
- **I-06** — Human-readable synthetic IDs instead of UUIDs.
- **I-07** — `propertyType: APARTMENT` presentation default (valid enum; dataset silent).
- **I-08** — HVA-005 seeded review audit (valid per BR-18; chronologically consistent; demonstrates audit-trail presentation).
- **I-09** — Stage-history actors render contract IDs (`STF-PRC-001`) because the contract exposes only `changedBy`.

## 7. Recommended corrections (not implemented)

1. Strip internal fields (`officerId`) from mock `Application`/summary serializers so the mock payloads are byte-level contract-exact (M-02).
2. Human visual pass of both PNGs against the running app to close the unverified-visual gap (M-03); adjust spacing/layout if the PNGs dictate a materially different arrangement (e.g., M-01).
3. Add the optional registration fields (phone/dateOfBirth/address) behind an "optional details" disclosure (M-04).
4. Consider removing or lazily batching "Mark all as read" once the real API exists (M-05).
5. When the API phase lands, back the document panel with `GET /api/documents/{id}/file` to enable viewing (M-06).
6. No changes are recommended to the ERD, OpenAPI contract, business rules or any approved design document — the frontend accommodates them as-is.

## Verdict

**Compliant with minor gaps** — no approved requirement, business rule, LLD flow, ERD entity or OpenAPI schema/enum/terminology is violated by the implementation. The gaps are: the unavoidable inability to visually verify the PNG wireframes in this environment (M-03), a small contract-exactness cleanup in the mock serializers (M-02), and several clearly-documented additive/minor choices (M-01, M-04–M-06, I-01–I-09).
