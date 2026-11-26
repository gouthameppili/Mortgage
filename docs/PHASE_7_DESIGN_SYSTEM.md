# Phase 7 Design System — Haven Mortgage Portal

**Status:** Approved for Implementation  
**Date:** 3 November 2026

---

## 1. Brand Direction

### Identity Statement
Haven is not a startup product. It is a mortgage processing system for a regulated bank.

Its visual language should communicate:
- **Institutional trust** — stable, deliberate, unhurried
- **Precision** — information is presented exactly, not approximately
- **Clarity** — every screen tells the user what matters now
- **Premium quality** — the product looks like it costs money to build

### Design Principles
1. **Structure over decoration** — whitespace and alignment create hierarchy, not visual effects
2. **Semantic colour** — every colour carries meaning; no decorative colour
3. **Typography does the work** — font weight and size variation replace graphic elements
4. **Consistent density** — the same spacing scale appears everywhere
5. **Role identity** — the three portals share the same foundation but read differently

---

## 2. Colour System

### Core Palette

The existing teal accent and slate neutrals from the approved wireframes are retained. The redesign deepens the visual identity by:
- Adding structured surface layers (not just white-on-slate-50)
- Making the sidebar feel like architecture, not just a panel
- Using slate-800 (not slate-900) as the primary heading colour for warmth
- Bringing role accent colours forward more deliberately

```
/* Neutrals */
--color-haven-ink: #0F172A;        /* slate-900 — primary text, sidebar */
--color-haven-ink-2: #1E293B;      /* slate-800 — headings */
--color-haven-body: #334155;       /* slate-700 — body copy */
--color-haven-muted: #64748B;      /* slate-500 — muted labels */
--color-haven-ghost: #94A3B8;      /* slate-400 — placeholder, icons */

--color-haven-surface: #F8FAFC;    /* slate-50 — page background */
--color-haven-panel: #FFFFFF;      /* white — cards, modals */
--color-haven-raised: #F1F5F9;     /* slate-100 — hover, skeleton */

--color-haven-border: #E2E8F0;     /* slate-200 — card borders */
--color-haven-divider: #F1F5F9;    /* slate-100 — table dividers */
--color-haven-input: #CBD5E1;      /* slate-300 — input borders */

/* Brand (Teal) */
--color-brand-600: #0D9488;        /* primary accent */
--color-brand-700: #0F766E;        /* hover accent */
--color-brand-50: #F0FDFA;         /* tint backgrounds */
--color-brand-100: #CCFBF1;        /* light pill backgrounds */
--color-brand-200: #99F6E4;        /* pill borders */

/* Semantic */
--color-status-satisfied: #059669;   /* emerald-600 */
--color-status-pending: #64748B;     /* slate-500 */
--color-status-action: #D97706;      /* amber-600 */
--color-status-exception: #DC2626;   /* rose-600 */

/* Role Accents */
--color-role-applicant: #0D9488;   /* teal-600 */
--color-role-officer: #4F46E5;     /* indigo-600 */
--color-role-processor: #9333EA;   /* purple-600 */

/* Semantic States */
--color-success-bg: #ECFDF5;
--color-success-border: #A7F3D0;
--color-success-text: #065F46;

--color-warning-bg: #FFFBEB;
--color-warning-border: #FDE68A;
--color-warning-text: #92400E;

--color-error-bg: #FEF2F2;
--color-error-border: #FECACA;
--color-error-text: #991B1B;

--color-info-bg: #F0F9FF;
--color-info-border: #BAE6FD;
--color-info-text: #0C4A6E;
```

### Sidebar Design
- Background: `#0B1628` — a deep navy (slightly warmer than pure slate-900)
- Brand mark: teal-600 square with white "H"
- Active nav: `#162033` fill + 3px left bar in teal-500
- Hover: `#132035` fill
- Text: white for active, slate-400 for inactive, slate-600 for labels
- Bottom zone: slate-800 surface with role-accented avatar

### Document Status Colours
| Status | Background | Text | Border |
|---|---|---|---|
| PENDING | slate-100 | slate-500 | slate-200 |
| SATISFIED | emerald-50 | emerald-700 | emerald-200 |
| ACTION_REQUIRED | amber-50 | amber-800 | amber-200 |
| EXCEPTION | rose-50 | rose-800 | rose-200 |

### Application Stage Colours
The stage tracker uses a single progression colour (teal) with clear completed/current/pending visual states. No different colour per stage.

---

## 3. Typography

### Type Scale
Haven adopts **Inter** as a supplementary font with graceful fallback to system-ui. Inter provides superior number tabular spacing and legibility at small sizes, which matters for financial values.

```css
font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif;
```

> Note: Inter will be loaded as a variable font from Google Fonts via `@import` in `index.css`. This does not require a new npm package.

### Scale Definition

| Role | Size | Weight | Line Height | Usage |
|---|---|---|---|---|
| Display | 36px | 700 | 1.1 | Auth page headlines |
| H1 | 26px | 700 | 1.2 | Page titles |
| H2 | 18px | 650 | 1.3 | Card headings, section titles |
| H3 | 15px | 600 | 1.4 | Sub-section headings |
| Body | 14px | 400 | 1.6 | Body copy, descriptions |
| Label | 13px | 500 | 1.4 | Field labels, table data |
| Caption | 12px | 400 | 1.4 | Footnotes, timestamps |
| Micro | 11px | 500 | 1.3 | Eyebrows (uppercase + tracked) |
| Numeric | 32px | 700 | 1 | Metric card values |
| Mono | 13px | — | — | Application IDs, codes |

### Financial Values
- All monetary values: `font-variant-numeric: tabular-nums`
- Amount displays: Semibold, slate-900
- Application IDs: `font-mono text-[13px]`
- Timestamps: Caption scale, muted

### Eyebrow Pattern
Uppercase, tracked (letter-spacing: 0.08em), micro size, teal-600 for brand, slate-500 for labels.

---

## 4. Layout and Spacing

### Page Grid
- Sidebar: 256px fixed, hidden below `lg` breakpoint
- Content area: `flex-1 min-w-0`
- Page content padding: `px-6 pb-16 pt-8 lg:px-10`
- Max content width: none (fills available)

### Spacing Scale (Tailwind)
All layout spacing uses the Tailwind default scale. Key values:
- Component internal padding: 6 (1.5rem)
- Card padding: 6 (1.5rem), lg 8 (2rem) for key cards
- Between sections: 6 (1.5rem)
- Between cards in grid: 5 (1.25rem)
- Form field gap: 5 (1.25rem)
- Table cell padding: `px-5 py-4`

### Header
- Height: 64px (h-16)
- Background: white
- Bottom border: slate-200

### Card Anatomy
- Background: white
- Border: 1px solid slate-200
- Border radius: 12px (rounded-xl)
- Box shadow: none on default; `shadow-sm` for raised state (modals, dropdowns)
- Card header: px-6 pt-6 pb-4, border-b slate-100, h2 18px/600
- Card body: px-6 py-5

### Responsive Breakpoints
| Breakpoint | Min-width | Purpose |
|---|---|---|
| sm | 640px | 2-col forms, show more table cols |
| md | 768px | 2-3 col metric grids |
| lg | 1024px | Show sidebar, 2-col layouts |
| xl | 1280px | Wider content areas |

### Form Layout
- Single column on mobile
- 2-column grid on sm+ for paired fields
- Field label: 13px/500 slate-900
- Validation error: 12px rose-600, below field
- Input height: 40px (h-10)
- Input border: slate-300, focus: teal-600 + ring-teal-100

---

## 5. Component Rules

### Button
| Variant | Background | Text | Border | Hover |
|---|---|---|---|---|
| primary | slate-900 | white | — | slate-800 |
| accent | teal-700 | white | — | teal-800 |
| secondary | white | slate-900 | slate-300 | slate-50 |
| danger | rose-600 | white | — | rose-700 |
| ghost | transparent | slate-600 | — | slate-100 bg |
| outline | transparent | teal-700 | teal-200 | teal-50 bg |

Sizes: sm (h-8 px-3 text-xs), md (h-9 px-4 text-sm), lg (h-11 px-6 text-sm)  
Loading: replaced with spinner, aria-busy  
Disabled: opacity-50, cursor-not-allowed  
Focus: visible outline 2px offset 2px

### Badge (Status Pill)
22px height, rounded-full, 10px/700 uppercase, 0.06em letter-spacing  
Ring-1 ring-inset pattern retained from Phase 5.

### Card
No box shadow on standard cards. Use the `elevated` variant (`shadow-md`) for modals and slide-over panels.

### Input / Select / Textarea
- Height: 40px for single-line inputs
- Border: slate-300
- Focus ring: teal-600 border + ring-2 ring-teal-100
- Invalid: rose-400 border + ring-rose-200
- Disabled: slate-50 bg, slate-400 text

### Table
- `<table>` with `border-separate border-spacing-0` for clean overflow
- Headers: 11px/600 uppercase slate-500, letter-spacing 0.06em
- Rows: divide-y divide-slate-100
- Row hover: bg-slate-50/60
- Sticky headers on scrollable tables

### Stage Tracker
- Circle size: 32px
- Completed: teal-600 bg, white checkmark
- Current: slate-900 bg, white number, 2px teal ring at 3px offset
- Upcoming: slate-100 bg, slate-400 number, 1px slate-300 ring
- Connector: 4px bar — teal-600 for completed, slate-100 for upcoming
- Label: 11px below circles

### Status Indicators (Dot variant)
Inline dot indicators for lists/tables where a pill would be too heavy:
- 8px circle + label text
- Same colour mapping as pills

### Empty State
- White card, dashed border slate-200 (not slate-300)
- 48px icon circle (slate-100 bg)
- h3 15px/600
- p 14px muted
- CTA button below

### Loading / Skeleton
- Skeleton bars: slate-200 animated pulse
- Spinner: 20px, slate-200 track, teal-600 head
- Page-level loading: full-width skeleton replacing content area

---

## 6. Navigation Design

### Sidebar (Desktop)
```
┌──────────────────────────────────┐
│  ■ HAVEN                         │  brand mark (24px height)
│    Mortgage Portal               │  
├──────────────────────────────────┤
│  WORKSPACE                       │  section label
│                                  │
│  ▌ Dashboard           ●         │  active: 3px teal bar, ink fill
│    My Applications               │  inactive: slate-400
│    New Application               │
│    Documents                     │
├──────────────────────────────────┤  divider
│  Need help?                      │  demo tools section
│  □ Fail next API call            │
│  ↺ Reset demo data               │
│  ─────────────────────────────── │
│  → Log out                       │
│  ●  Arjun Mehta                  │  role-accented avatar
│     Applicant                    │
└──────────────────────────────────┘
```

### Header (Top bar)
```
[≡ menu]  Applicant Portal / Dashboard          [🔔 3] [AM]
```
- Left: hamburger (mobile only) + breadcrumb
- Right: notification bell (applicant only) + avatar pill

### Mobile Navigation
Slide-over drawer (not bottom nav) matching sidebar content.  
Backdrop overlay: slate-900/60, dismissable.

---

## 7. Role Differentiation

Each portal uses the same structural foundation but has a role accent applied:

| Role | Accent | Avatar | Sidebar Label |
|---|---|---|---|
| Applicant | teal-600 | teal-600 bg | Applicant workspace |
| Officer | indigo-600 | indigo-600 bg | Mortgage Officer workspace |
| Processor | purple-600 | purple-600 bg | Processing Team workspace |

The sidebar brand mark (teal square "H") remains consistent across roles — it identifies Haven, not the role. The role accent appears on:
- User avatar in sidebar footer
- User avatar in header
- Role badge in sidebar section label (light tinted pill)

---

## 8. Interaction States

### Hover
- Buttons: darken by one shade
- Nav items: `#162033` background fill
- Table rows: `bg-slate-50/60`
- Links: underline

### Focus
- Keyboard focus: 2px outline, 2px offset, teal-600 colour
- Applied to all interactive elements

### Active (pressed)
- Buttons: darken one further shade
- Scale transform: `scale-[0.98]` on click

### Disabled
- opacity-50, cursor-not-allowed
- No hover effects

### Loading (component-level)
- Replace button text with spinner
- aria-busy on container
- Disable form interactions

### Success
- Green checkmark animation (lightweight)
- Alert or inline success state

### Error
- Rose-600 border on field
- Error text below field
- Alert banner for form-level errors

---

## 9. Responsive Rules

| Screen | Sidebar | Layout | Table |
|---|---|---|---|
| Mobile (<1024px) | Hidden, drawer on menu tap | Single column | Priority cols only |
| Tablet (1024–1280px) | Fixed 256px | 2-col grids where appropriate | Standard |
| Desktop (>1280px) | Fixed 256px | Full layout | Full |

All metric grids (3-col KPI cards): single-col on mobile, 3-col on md+.  
Two-col form grids: single-col on mobile, 2-col on sm+.  
Application list table: hide "Last Updated" on mobile.

---

## 10. Animation Policy

Animations are used only where they aid comprehension:
- Page skeleton → content: opacity fade (150ms)
- Alert appearance: slide-in from top (200ms)
- Modal open: scale + fade (200ms)
- Stage tracker: no animation (static representation of truth)
- Sidebar drawer: slide-in from left (200ms)
- Upload progress: linear fill (real-time feedback)

No decorative animations. No hover effects with complex transitions.

---

## 11. Accessibility Baseline

- All interactive elements have visible focus states
- ARIA labels on icon-only buttons
- `aria-current="step"` on stage tracker
- `aria-busy` on loading states
- `aria-invalid` on invalid inputs
- `role="alert"` on error/success alerts
- Skip-to-content link (already implemented)
- Colour is never the sole indicator of state (always accompanied by text/icon)
- Minimum contrast ratio: 4.5:1 for normal text, 3:1 for large text
