# Phase 5 Design Correction Report — Approved Wireframe Alignment

**Project:** BNK-07 Haven Mortgage Portal (capstone)
**Phase:** 5 — Frontend build, corrected against the approved SVG wireframes
**Scope of this report:** visual/structural correction of the existing React frontend to match the approved wireframes, verification (tests + build), screenshot capture, and documented deviations.
**Date:** 3 November 2026

---

## 1. Constraint compliance

The correction touched **frontend code and tests only**. The following were **not modified**:

- Backend service and Prisma schema / SQLite database
- AI service
- ERD, HLD, LLD, OpenAPI contract, PRD, business rules BR-01…BR-23
- Synthetic PDFs and dataset

All approved functionality is preserved: mock services with simulated latency/refusals, role guards, workflow gates (submission, checklist locks, transition rules, officer review, notification ownership), and the no-real-backend / no-AI constraint.

---

## 2. Wireframes inspected (source of truth)

All 22 approved SVG wireframes were read in full (as XML/text) and used as the design source:

**Low-fidelity (`CAP-DOCS/WIREFRAMES/BNK07_Low_Fidelity_SVG_Wireframes/`):**
01_login, 02_registration, 03_dashboard, 04_application_list, 05_application_create, 06_document_upload, 07_application_tracker, 08_application_details, 09_notifications, 10_officer_workspace (+registration variant).

**High-fidelity (`CAP-DOCS/WIREFRAMES/high-svg/`):**
login, registration, Haven_Applicant_Dashboard_Final, create, tracker, documents, application-details_2, notifications, officer, exception, processing.

Design tokens extracted from the high-fidelity SVGs (exact fills verified in the SVG source):

| Token | Value |
| --- | --- |
| Sidebar / ink | `#0F172A` (slate-900) |
| Page background | `#F8FAFC` (slate-50) |
| Primary accent | `#0D9488` (teal-600), hover `#0F766E` (teal-700) |
| Active nav item | `#1E293B` background, 4px teal left bar, white label |
| Card border | `#E2E8F0` (slate-200), radius 12, no shadow |
| Text | `#0F172A` headings, `#475569`/`#64748B` secondary |
| Role accents | Applicant teal; Officer indigo `#4F46E5`/`#818CF8`; Processor fuchsia `#C026D3`/`#E879F9` |
| Pills | 22px capsules, 10px/800 uppercase — slate/teal/emerald/amber/rose per state |

> **Limitation:** the companion PNG exports (`LOWFIDELITY.png`, `HIGHFIDELITY.png`) could not be visually inspected by the assistant (no image-input capability). All findings below derive from the SVG sources, which encode the complete layout, colours and copy. Aesthetic qualities only present in the PNGs (e.g., font rendering) were not verifiable.

---

## 3. Wireframe → route/component mapping (as corrected)

| Wireframe | Route | Component |
| --- | --- | --- |
| login.svg | `/login` | `pages/auth/LoginPage.jsx` (rewritten) |
| registration.svg | `/register` | `pages/auth/RegisterPage.jsx` (rewritten) |
| Haven_Applicant_Dashboard_Final.svg | `/app` | `pages/applicant/ApplicantDashboardPage.jsx` (**new**) |
| 04 / application list | `/app/applications` | `pages/applicant/MyApplicationsPage.jsx` (moved from `/app`) |
| create.svg | `/app/applications/new` | `pages/applicant/NewApplicationPage.jsx` (rewritten) |
| tracker.svg | `/app/applications/:id` | `pages/applicant/ApplicationDetailPage.jsx` (tracker restyle) |
| application-details_2.svg | `/app/applications/:id/details` | `pages/applicant/ApplicationDetailsPage.jsx` (**new**) |
| documents.svg | `/app/documents` | `pages/applicant/DocumentCentrePage.jsx` (**new**) |
| notifications.svg | `/app/notifications` | `pages/applicant/NotificationsPage.jsx` (restyled) |
| submission confirmation | `/app/applications/:id/submitted` | `pages/applicant/SubmissionConfirmationPage.jsx` (restyled) |
| officer.svg | `/officer` | `pages/officer/OfficerDashboardPage.jsx` (rewritten) |
| exception.svg | `/officer/exceptions[/:applicationId]` | `pages/officer/OfficerExceptionReviewPage.jsx` (**new**) |
| officer detail (low-fi 10) | `/officer/applications/:id` | `pages/officer/OfficerApplicationDetailPage.jsx` (rewritten) |
| processing.svg | `/processor` | `pages/processor/ProcessorWorklistPage.jsx` (rewritten) |
| processor detail | `/processor/applications/:id` | `pages/processor/ProcessorApplicationDetailPage.jsx` (restyled) |

Shared layout rebuilt to match: `AppShell.jsx` (240px slate-900 sidebar with teal brand block, section labels, active-item teal bar, role-accented avatar, Log out, demo tools; mobile drawer; dark demo banner) and `Header.jsx` (64px topbar with breadcrumb "Portal / *Title*", notification bell with unread dot, role-accented avatar).

Sidebar navigation per the wireframes: Applicant — Dashboard, My Applications, New Application, Documents; Officer — Officer Workspace, Exception Review; Processor — Processing Queue.

---

## 4. Design-system changes (`src/components/ui`, `src/index.css`)

- `index.css`: `brand-*` tokens remapped from the previous indigo scale to the approved teal scale (`#0d9488`, `#0f766e`, `#ccfbf1`, …); body background slate-50.
- `Button.jsx`: primary = slate-900 ink; new `accent` variant = teal-700; secondary = white with slate-300 border; rounded-md, semibold; sizes sm/md/lg; loading spinner.
- `Badge.jsx`: 22px capsules, 10px/800 uppercase with tone map slate/teal/brand/emerald/amber/rose/sky matching the wireframe pills.
- `PageHeader.jsx`: teal uppercase eyebrow + 24px/800 title + muted subtitle + actions slot.
- `Table.jsx`: white card wrapper, sentence-case headers, hairline row dividers.
- `StatCard.jsx` (new): label, large value, footnote, optional icon bubble.
- `Card.jsx`: radius 12, no shadow, hairline borders; `CardHeader` 16px/700 + description.
- `Fields.jsx`: 13px/600 labels, slate-300 controls, teal focus ring; `Input`/`Select`/`Textarea` with `invalid` handling.
- `Loading.jsx`: teal spinner + skeletons.
- `Alert.jsx`, `ConfirmDialog.jsx`, `Modal.jsx`, `EmptyState.jsx`: tone/spacing aligned (retained structure).

Domain components rebuilt or touched:

- `StageTracker.jsx`: 32px circles — teal ✓ done, ink current with teal ring (keeps `aria-current="step"`), slate pending; 4px connector bars.
- `StatusBadges.jsx`: teal tones for ACTIVE/stage badges; new `RowIcon` 32px icon bubbles.
- `AskHavenLauncher.jsx` (new): "Ask Haven ↗" FAB (all applicant screens) and dashboard bar variant; opens an explicit "Not implemented in Phase 5" dialog — no AI behaviour.
- `NotificationItem.jsx`, `ChecklistItemCard.jsx`, `UploadPanel.jsx`: icon bubbles, NEW/READ pills, ghost mark-read, dark file button, teal progress, primary/secondary upload variants, per-item upload history.
- `OfficerReviewPanel.jsx`: refactored into an embeddable decision form (framed by hosts per exception.svg) — decision radio cards, mandatory reason, confirm dialog, audit summary; EXCEPTION-only eligibility preserved (AI REJECTED never overridable).
- `TransitionPanel.jsx`, `StageHistoryTimeline.jsx`, `ReviewAuditPanel.jsx`, `AttemptHistory.jsx`, `ApplicationDetailsCard.jsx`, `OutstandingPill.jsx`: accent/token cleanup only (behaviour unchanged).
- Removed: `CopilotPlaceholder.jsx` (orphaned; superseded by `AskHavenLauncher`).

---

## 5. New pages implemented (per wireframes)

### Applicant dashboard (`/app`) — Haven_Applicant_Dashboard_Final.svg
Date eyebrow, time-of-day greeting, "Start a new application" CTA; three metric cards (progress card with inline % bar, requested loan amount, documents to action); application-journey stepper; checklist preview (3 rows); "Next step" guidance card derived from real state (draft → submit, ACTION_REQUIRED → re-upload, EXCEPTION → under review, PENDING → upload, else all-satisfied note); compact Ask Haven bar.

### Document Centre (`/app/documents`) — documents.svg
Three metrics (total required / satisfied / need attention); required-documents rows with latest-upload meta and Upload/Re-upload action expanding the restyled `UploadPanel`; application selector when several applications exist; "only the latest validated upload determines status" note; drafts prompt submission first.

### Application details (`/app/applications/:id/details`) — application-details_2.svg
Property information card, application summary card (ID / submitted / current stage / status), and a merged "Recent application activity" feed (stage history + document uploads, newest first). The wireframe's **"Property status" field is intentionally omitted** — no backing field exists in the approved ERD/OpenAPI contract.

### Officer exception review (`/officer/exceptions`) — exception.svg
Left: application context, "AI validation summary" panel, uploaded-document box (dashed, metadata only). Right: "Record manual decision" reusing the restyled `OfficerReviewPanel` (decision + mandatory reason + confirm). Application selector when multiple assigned cases carry exceptions; empty state when none.

### Routing changes (`App.jsx`)
`/app` now points to the dashboard; the list moved to `/app/applications`; tracker stays at `/app/applications/:id`; new routes `/app/applications/:id/details`, `/app/documents`, `/officer/exceptions[/:applicationId]`. Guards and role separation unchanged.

---

## 6. Contract alignment (OpenAPI conformance decisions)

1. **Phone number mandatory tension.** Both wireframes mark phone as required on registration, but the approved `RegisterRequest` contract declares phone optional. Resolution: the UI requires phone (matching the wireframe) while the service stores it via the contract-optional field with format/length validation when present — no contract breach, wireframe parity preserved.
2. **Wireframe-only fields omitted.** Property status (details), property status / valuation date / employment type / annual income (create form) have no OpenAPI backing and are not rendered; the create form exposes exactly the four contract fields (propertyAddress, propertyType, estimatedPropertyValuePaise, requestedLoanAmountPaise).
3. **`ApplicationSummary` has no checklist/exception counts.** The officer dashboard hydrates per-application details client-side (Promise.all keyed on application ids) to compute "N / 5 satisfied" and exception columns **without changing any service response shape**.
4. **No binary document viewer.** The OpenAPI contract has no document-download endpoint, so the "open original" affordance is omitted; documents are represented by metadata only (filename, size, timestamps, validation result).
5. **officerId leak fix (M-02).** `toSummary()`/`toDetail()` now strip the internal `officerId` (auto-assignment is internal routing state, not part of the approved `ApplicationSummary`); `processorService.transitionResponse` likewise returns the contract-shaped summary. The workflow test previously asserted the internal field; it now asserts `officerId` is **absent** from the serialized summary.
6. **Mock identifiers preserved.** The wireframes' sample IDs/names (HAV-2026-00124, "Arjun Goud", "Priya Sharma") are placeholders; the approved seeded mock dataset identifiers (HVA-001…HVA-006, Arjun Mehta, …) are retained for cross-document consistency.

---

## 7. Test and build results

- **Unit/render tests:** `npm test` → **4 files / 53 tests, all passing** (`vitest` v4).
  - `App.render.test.jsx` (29 tests): updated to the corrected routes/labels — dashboard at `/app`, list at `/app/applications`, tracker/details/document-centre/exception-review coverage, restyled officer pills, processor next-action labels, role separation, cross-role workflow smoke, Ask Haven dialog.
  - `workflow.test.js`: officerId-absence assertion (contract), all workflow/refusal/audit rules re-verified.
  - `StageTracker.test.jsx`: unchanged and green (five labels + `aria-current="step"` semantics kept).
  - `LoginPage.test.jsx`: unchanged and green (pinned strings preserved: "Sign in", email/password validation, demo accounts panel, sessionStorage `haven.mockSession`).
- **Production build:** `npm run build` → success (vite 8; 1743 modules; gzip JS 122 kB / CSS 8 kB).
- **Behaviour fixes surfaced during verification:** missing `useState` import (NewApplicationPage), invalid default import (exception review Select), icon-object render crash (ApplicationDetailsPage activity feed), officer-dashboard hydration race (details settled before table render), stray `invalid` attribute on a raw textarea.

---

## 8. Screenshot evidence

Captured with Playwright 1.64 (Microsoft Edge headless, 1440×900, full-page) against the Vite dev server, authenticated via the approved mock-session key (`sessionStorage["haven.mockSession"]`):

`docs/screenshots-phase5-correction/`
01-login.png, 02-register.png, 03-applicant-dashboard.png, 04-applicant-my-applications.png, 05-applicant-new-application.png, 06-applicant-tracker-hva001.png, 07-applicant-details-hva001.png, 08-applicant-document-centre.png, 09-applicant-notifications.png, 10-officer-workspace.png, 11-officer-exception-review.png, 12-officer-application-hva006.png, 13-processor-queue.png, 14-processor-application-hva001.png.

**Limitation:** the authoring model cannot visually inspect images (no image-input capability), so the PNGs were verified programmatically — every capture is non-empty (5.8–290 KB) and one capture was re-taken after a render crash was detected and fixed (07). Human review of the PNGs against the SVG wireframes is recommended as a final visual sign-off.

---

## 9. Documented deviations (summary)

1. Phone required in UI though contract-optional (wireframe parity; see §6.1).
2. Wireframe-only fields omitted where no contract backing exists (§6.2).
3. No binary document viewer — metadata only (§6.4).
4. Sample wireframe IDs/names not copied; approved mock dataset retained (§6.6).
5. PNG-only aesthetic qualities unverified by the assistant; SVG sources used as the complete design reference (§2).
6. "Forgot password?" is rendered as a non-functional labelled control with an explanatory tooltip (no such flow is approved in any phase).
7. Remember me is a visual control only; the mock session always restores from sessionStorage per the approved mock-auth design.

---

## 10. Deliverables

- Corrected frontend source under `frontend/src/` (components, pages, services, tests, styles).
- `docs/screenshots-phase5-correction/` — 14 authenticated route captures.
- This report.
