# Phase 7 — Screen & Route Inventory

**Project:** BNK-07 Haven Mortgage Portal  
**Document:** Screen & Route Inventory  
**Date:** 3 November 2026  
**Status:** Approved & Implemented  
**Scope:** Complete Product-Level Redesign Across All Roles  

---

## 1. Executive Summary

Phase 7 delivered a comprehensive visual and architectural redesign of the Haven mortgage portal, elevating the entire user interface into a distinctive, trustworthy, premium digital banking experience.

The redesign covers **17 routes** across **3 distinct user roles** (Applicant, Mortgage Officer, Processing Team) plus public authentication and edge error routes. Every screen adheres strictly to the approved [Phase 7 Design System](file:///docs/PHASE_7_DESIGN_SYSTEM.md), maintaining complete fidelity to the underlying business rules, stage workflows, document validation statuses, and mock/API service contracts.

---

## 2. Route & Screen Inventory

| Route | Role | Screen Name | Key Features & Architecture | Redesign Status |
|---|---|---|---|---|
| `/login` | Public | Sign In | Editorial dual-panel layout, brand messaging, role quick-fill presets, accessible form validation | ✅ Complete |
| `/register` | Public | Create Account | Streamlined applicant registration, financial terms acknowledgment, clean validation | ✅ Complete |
| `/app` | `APPLICANT` | Applicant Dashboard | Portfolio KPI cards, active application summary card with stage progress, recent document tracker | ✅ Complete |
| `/app/applications` | `APPLICANT` | My Applications | Filterable application portfolio table, stage badges, loan summary metrics, quick detail links | ✅ Complete |
| `/app/applications/new` | `APPLICANT` | New Application | Multi-section structured loan application form (Property, Loan, Financials) with inline validation | ✅ Complete |
| `/app/applications/:id` | `APPLICANT` | Application Tracker | 5-stage responsive progress tracker, document checklist status cards, upload triggers, timeline | ✅ Complete |
| `/app/applications/:id/details` | `APPLICANT` | Application Details | Read-only comprehensive loan dossier (Property, Financial, Stage History, Officer notes) | ✅ Complete |
| `/app/applications/:id/submitted` | `APPLICANT` | Submission Confirmation | Celebratory yet restrained banking receipt, reference code badge, next-steps roadmap | ✅ Complete |
| `/app/documents` | `APPLICANT` | Document Centre | Centralized document repository, 5 mandatory checklist cards, drag-and-drop upload, validation status | ✅ Complete |
| `/app/notifications` | `APPLICANT` | Notifications | Notification center with unread filtering, stage milestone badges, mark all read actions | ✅ Complete |
| `/officer` | `OFFICER` | Officer Dashboard | Risk triage KPI cards, exception queue alert banner, assigned applications table | ✅ Complete |
| `/officer/exceptions` | `OFFICER` | Exception Review Worklist | Filtered worklist of all applications with `EXCEPTION` checklist items requiring officer sign-off | ✅ Complete |
| `/officer/exceptions/:applicationId` | `OFFICER` | Deep Exception Review | Direct exception triage for a specific application with side-by-side audit notes | ✅ Complete |
| `/officer/applications/:id` | `OFFICER` | Officer Application Detail | Complete underwriting view: exception adjudication panel, document history, audit trail | ✅ Complete |
| `/processor` | `PROCESSOR` | Processor Worklist | Operational processing queue, filterable by stage, valuation scheduling status, SLA monitoring | ✅ Complete |
| `/processor/applications/:id` | `PROCESSOR` | Processor Application Detail | Stage transition control panel, valuation scheduling modal, checklist completeness audit | ✅ Complete |
| `*` | All | Not Found (404) | Branded 404 recovery page with role-aware return navigation | ✅ Complete |

---

## 3. Role-Based Navigation & Layout Architecture

### 3.1 Unified `AppShell` Architecture
The previous generic, flat sidebar was replaced with an institutional **Deep Navy (`#0B1628`) Shell** featuring:
- **Left Navigation Rail (260px desktop)**:
  - High-trust Haven emblem and badge with role indicator (`Applicant Portal`, `Officer Portal`, `Processing Workstation`).
  - Hierarchical navigation groupings with active indicator pill and subtle glow.
  - Active user profile card with role-accented avatar ring and one-click session logout.
- **Top Utility Header (64px)**:
  - Contextual breadcrumbs (`Haven / Applications / HVA-001`).
  - Active notification bell with unread badge counter.
  - Role-specific quick action triggers (e.g., "Ask Haven" Copilot trigger).
- **Mobile Responsive Drawer**:
  - Off-canvas navigation on viewports `< 1024px` with smooth sliding animation and background scrim.
  - Preserved thumb-friendly action tap targets (minimum 44x44px).

### 3.2 Role Navigation Matrix

```mermaid
graph TD
    subgraph Public
        L["/login (Sign In)"]
        R["/register (Sign Up)"]
    end

    subgraph Applicant ["Role: APPLICANT (Arjun Mehta)"]
        A_D["/app (Dashboard)"]
        A_A["/app/applications (My Applications)"]
        A_N["/app/applications/new (New Application)"]
        A_T["/app/applications/:id (Tracker)"]
        A_Det["/app/applications/:id/details (Details)"]
        A_S["/app/applications/:id/submitted (Confirmed)"]
        A_Doc["/app/documents (Document Centre)"]
        A_Not["/app/notifications (Notifications)"]
    end

    subgraph Officer ["Role: OFFICER (Neha Sharma)"]
        O_D["/officer (Dashboard)"]
        O_E["/officer/exceptions (Exception Queue)"]
        O_Det["/officer/applications/:id (Underwriting Detail)"]
    end

    subgraph Processor ["Role: PROCESSOR (Ananya Iyer)"]
        P_W["/processor (Worklist)"]
        P_Det["/processor/applications/:id (Stage Transition & Valuation)"]
    end

    L --> A_D
    L --> O_D
    L --> P_W
```

---

## 4. Reusable UI Components & Primitives

All UI components were refactored or created from scratch into cohesive, accessible primitives:

| Category | Component | Purpose & Visual Features |
|---|---|---|
| **Layout** | `AppShell` | Responsive institutional frame, deep navy sidebar, role badges, mobile off-canvas drawer |
| | `Header` | Contextual breadcrumb navigation, live notification count, user avatar |
| | `Guards` | Role verification (`RequireRole`), unauthenticated routes (`PublicOnly`), institutional 403 `ForbiddenPage` |
| **Primitives** | `Button` | 5 variants (`primary`, `accent`, `secondary`, `danger`, `ghost`), 3 sizes, loading spinners |
| | `Badge` | Hairline bordered pill with semantic color mappings (Teal, Amber, Rose, Indigo, Sky, Slate) |
| | `Card` / `KpiCard` | Premium white surface with `#E2E8F0` hairline border, subtle drop shadow, optional accent edge |
| | `Fields` | Institutional form controls (`Input`, `Select`, `Textarea`) with focus ring `#0D9488`, error states |
| | `StatCard` | Financial metric cards with uppercase tracking, large tabular values, and delta indicators |
| | `Alert` | 4 semantic tones (`info`, `success`, `warning`, `error`) with matching Lucide icons |
| | `Table` | Tabular financial data grid with uppercase headers, hover rows, and responsive scroll container |
| | `Modal` | Accessible backdrop dialog with focus management, header, body, and action footer |
| | `ConfirmDialog` | High-risk action confirmation modal (e.g. stage transition, exception sign-off) |
| | `EmptyState` | Empty state cards with soft icon circles, informative titles, and guided primary CTA |
| | `ErrorState` | Error recovery component with retry handler and fallback technical details |
| | `Loading` | `Spinner`, `Skeleton`, and `SkeletonList` placeholders preserving layout height |
| **Domain** | `StageTracker` | 5-stage progress indicator with responsive linear connecting bar, active glowing pulse |
| | `StatusBadges` | High-precision badges for `ChecklistStatusBadge`, `ValidationResultBadge`, `StageBadge` |
| | `ChecklistItemCard` | Interactive document card displaying status, mime size, attempt history, and upload button |
| | `UploadPanel` | Drag-and-drop document uploader with simulated PDF validation feedback |
| | `OfficerReviewPanel`| Adjudication form requiring mandatory written justification for `EXCEPTION` approvals |
| | `TransitionPanel` | Processor stage transition selector enforcing eligible workflow paths |
| | `AskHavenLauncher` | Dual-mode floating action launcher & inline bar for Document Copilot |
| | `StageHistoryTimeline`| Chronological audit trail of application state changes with timestamp & actor |

---

## 5. Responsive Behavior Across Viewports

| Breakpoint | Width | Navigation Strategy | Layout Adaptation |
|---|---|---|---|
| **Desktop** | `1440px+` | Permanent 260px Deep Navy sidebar rail | 3-column and 4-column KPI grid, side-by-side dossier panels |
| **Tablet** | `1024px` | Condensed sidebar or 2-column stacked panels | 2-column KPI grid, full-width checklist rows, condensed table padding |
| **Mobile** | `390px` | Slide-in drawer with hamburger toggle button | Single-column stacked cards, horizontally scrollable data tables, full-width buttons |

All 14 screens have been verified and captured across these three exact dimensions without layout breaks, text clipping, or overlapping controls.
