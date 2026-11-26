# PREMIUM UI DESIGN SYSTEM

**Project:** Haven Mortgage Application Tracker & Document Copilot (BNK-07)  
**Date:** 2026-11-04  
**Author:** Antigravity (Lead AI Software Engineering Agent)  
**Status:** COMPLETE & AUTHORITATIVE  

---

## 1. Visual Philosophy & Foundations

The Haven design system establishes a premium, authoritative, and human-centric banking aesthetic. Built around deep midnight navies, crisp slate surfaces, tailored teal accents, and clean typography, it evokes the security of an institutional bank combined with the clarity and speed of modern fintech.

---

## 2. Color Palette & Semantic Tokens

### 2.1 Core Palette

```
+----------------------------------------------------------------------------------+
| Brand Teal        #0D9488  -- Primary interactive accent, progress bars, focus   |
| Brand Light       #F0FDFA  -- Teal tint backgrounds, active item indicators      |
| Deep Navy         #0B1628  -- Sidebar surface, institutional brand containers     |
| Midnight Navy     #070D1A  -- Dark mode primary background                        |
| Navy Card Surface #112035  -- Dark mode elevated card and panel background        |
| Navy Border       #162033  -- Dark mode subtle structural hairline dividers      |
| Light Background  #F8FAFC  -- Light mode primary canvas surface                   |
| Card Light        #FFFFFF  -- Light mode card, modal, and drawer surface          |
| Text Primary (L)  #0F172A  -- Slate 900 high-contrast body & headings             |
| Text Secondary (L)#64748B  -- Slate 500 metadata and supporting copy              |
| Text Primary (D)  #F1F5F9  -- Slate 100 high-contrast text in dark theme          |
| Text Secondary (D)#94A3B8  -- Slate 400 supporting copy in dark theme             |
+----------------------------------------------------------------------------------+
```

### 2.2 Role-Differentiated Accents

Each user role is visually distinguished to prevent operational confusion:
- **Applicant:** Brand Teal (`#0D9488`) · Tone: Clean, approachable consumer fintech.
- **Mortgage Officer:** Operational Indigo (`#4F46E5` / `#4338CA`) · Tone: Prudent, investigatory, exception review.
- **Processing Team:** Executive Purple (`#9333EA` / `#7E22CE`) · Tone: Administrative stage gating, workflow progression.

### 2.3 Status Tones & Semantics

| Semantic State | Pill Tone | Light Classes | Dark Classes |
|---|---|---|---|
| Satisfied / Active | `emerald` | `bg-emerald-50 text-emerald-700 ring-emerald-200` | `dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800` |
| Action Needed / Draft | `amber` | `bg-amber-50 text-amber-800 ring-amber-200` | `dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800` |
| Exception / Blocked | `rose` | `bg-rose-50 text-rose-800 ring-rose-200` | `dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800` |
| Verification / Review | `sky` | `bg-sky-50 text-sky-700 ring-sky-200` | `dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-800` |
| Completed / Info | `slate` | `bg-slate-100 text-slate-600 ring-slate-200` | `dark:bg-navy-800 dark:text-slate-300 dark:ring-navy-700` |

---

## 3. Typography & Financial Numerics

- **Typeface:** Inter (`@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap")`).
- **Feature Settings:** `"kern" 1, "liga" 1, "calt" 1`.
- **Financial Numbers:** Tabular figures (`font-variant-numeric: tabular-nums`, `.tabular-nums`, `.font-mono`) applied to all currency amounts (₹ Lakhs, Paise), dates, and application IDs.
- **Scale:**
  - H1 Page Title: 24px (`text-2xl`) · Weight: 700 (`font-bold`) · Tracking: `-0.025em`.
  - H2 Section Header: 15px (`text-[15px]`) · Weight: 600 (`font-semibold`) · Tracking: `-0.015em`.
  - KPI Big Number: 24px-30px (`text-2xl` - `text-3xl`) · Weight: 700 (`font-bold`).
  - Body Text: 14px (`text-sm`) · Weight: 400 (`font-normal`) · Leading: 1.5.
  - Microcopy / Eyebrows: 10px-11px (`text-[10px]` - `text-[11px]`) · Weight: 600 · Uppercase · Tracking: `+0.05em`.

---

## 4. Components & Elevation Hierarchy

### 4.1 Card & KpiCard
- Rounded 12px corners (`rounded-xl`).
- 1px hairline border (`border-slate-200` / `dark:border-navy-800`).
- Crisp zero-shadow background elevation for reduced visual clutter, with subtle accent border options (`amber`, `emerald`, `rose`, `teal`).

### 4.2 Modal & Slide-Over Dialog
- Rounded 16px corners (`rounded-2xl`).
- High-elevation soft shadow (`shadow-2xl`).
- Backdrop: `bg-slate-900/60 backdrop-blur-sm` (Light) / `bg-black/70 backdrop-blur-sm` (Dark).
- Focus-trapping with `Escape`-key dismissal and accessible `aria-labelledby`.

### 4.3 Form Controls & Inputs
- Consistent 40px height (`h-10`) across text inputs, selects, and buttons.
- Distinct focus states: `focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:focus:ring-brand-900/40`.
- Inline error messages with `aria-invalid` and `role="alert"`.

### 4.4 Buttons
- Variants: `primary` (Institutional slate/white), `accent` (Brand teal `#0D9488`), `secondary` (bordered neutral), `danger` (rose-600), `ghost`, `outline`.
- Interactive feedback: `active:scale-[0.98]` and smooth 150ms transitions.

### 4.5 ThemeToggle
- Accessible three-state cycle (`light` -> `dark` -> `system`).
- Zero-flash inline hydration script in `<head>`.
- Responsive placement in top application header.

---

## 5. Accessibility Compliance

- **Contrast Ratios:** All text combinations exceed WCAG 2.1 AA (4.5:1 for normal body text, 3:1 for large headers and status badges).
- **Keyboard Traversal:** Complete keyboard accessibility across forms, modals, tables, and dropdowns with visible focus rings (`outline: 2px solid #0d9488`).
- **Screen Reader Support:** Accessible landmark roles (`<header>`, `<nav>`, `<main>`, `<aside>`), ARIA labels on icon buttons, and polite live status regions for upload progression.

