# Wireframe Inventory — Haven (BNK-07)

Screen inventory from the approved PRD + discovery report. Every screen must implement the four honest states: **empty / loading / error / success** (FS §1). Low-fi wireframes are drawn during Phase 2 UI work; this file is the contract for what exists.

| # | Screen | Role(s) | Key elements | Stories |
|---|--------|---------|--------------|---------|
| S1 | Login | all | email, password, submit; inline validation errors; link to register | US-01 |
| S2 | Register | public → Applicant | name, email, password; applicant-only note; error/success states | US-01 |
| S3 | My Applications (dashboard) | Applicant | list: ID, property, stage, status, outstanding count; empty state before first application; "New application" action; create/submit form (property address, property type, estimated value, requested loan amount) | US-02, US-03 |
| S4 | Application Tracker & Checklist | Applicant | 5-stage tracker with current stage highlighted; status badge; checklist of 5 items with PENDING/SATISFIED/ACTION_REQUIRED/EXCEPTION chips; outstanding count | US-03, US-04 |
| S5 | Document Upload & Validation | Applicant | per-item upload control (PDF), upload progress, outcome panel (ACCEPTED/REJECTED/EXCEPTION) with reason text; attempt history; re-upload enabled per item rules | US-05, US-06, US-07 |
| S6 | Status Copilot Chat | Applicant | persistent message thread (survives refresh); grounded answers; source citations on general answers; refusal messages; input box | US-08, US-09 |
| S7 | Notifications | Applicant | list of notifications, unread indicator, mark-as-read | US-12 |
| S8 | Officer Blockers Dashboard | Officer | table: application ID, applicant name, stage, status, outstanding count, needs-attention flag; filter to assigned | US-10 |
| S9 | Officer Application Detail | Officer | checklist + documents + AI validation results; exception review panel: decision (SATISFIED / ACTION_REQUIRED) + mandatory reason; audit confirmation | US-10 |
| S10 | Processor Worklist | Processor | ACTIVE applications; transition actions with gate feedback (why refused); valuation booking form (3→4); valuation completion form (4→5) | US-11 |
| S11 | App shell / navigation | all | role-aware nav (applicant / officer / processor), auth state, logout; reused across all screens | US-01 |

**State matrix per screen (required):**

| State | Expected behaviour |
|---|---|
| Empty | e.g., no applications yet → onboarding message + create action |
| Loading | skeleton/spinner; no blank screens |
| Error | structured backend error surfaced inline; retry affordance |
| Success | data rendered with correct stage/status/checklist state |

**Demo-critical copy:** Stage 5 ("Ready for Bank Assessment") must never be labelled "approved" (BR-01).
