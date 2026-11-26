# Haven BNK-07 — Phase 5 Visual Redesign: Design Comparison

**Status:** Design exploration for product-owner review. **Advisory only — no concept has been implemented, and the product owner selects the final direction.**

**Prototype screen:** Applicant Dashboard (the required reference screen).
**Data:** Identical approved mock data in all three concepts — application **HVA-001 · Arjun Mehta · ACTIVE · Document Verification (stage 3 of 5, 60%) · loan ₹38,00,000 against property value ₹50,00,000 · all 5 checklist items Satisfied · 1 unread notification**. No invented statuses, values or rules.

**Run a prototype:** open any `concept-*/index.html` directly in a browser (self-contained HTML/CSS, no dependencies, no build step). Optimised for 1440 × 900; verified at 1024 × 768.

---

## 1. How the concepts were compared

All three prototypes render the same information architecture required by the brief:

1. Haven brand + primary navigation (sidebar with active state)
2. Header with page context, notifications (1 unread) and profile
3. Date eyebrow + applicant greeting + page heading
4. Primary action — Start a new application
5. Three KPI cards (progress / requested loan / documents to action)
6. Five-stage application journey tracker
7. Document checklist preview (five approved items)
8. Next-step guidance
9. Ask Haven entry point, explicitly labelled "Coming in a later phase"

**Verification performed (programmatic, per quality gate):**
- Rendered each prototype in headless Chromium/Edge via Playwright at 1440 × 900 and 1024 × 768.
- Checked a 47-item content-parity list against the rendered `innerText` of each concept — **0 missing items in all three** (`screenshots/verification-results.json`).
- Checked for JavaScript/page errors, failed resource requests and horizontal overflow — **0 errors, 0 overflow** at both viewports.
- Captured 9 real screenshots (3 concepts × viewport/full-page + narrow viewport).

**Honest limitations:**
- The authoring model has **no image-input capability**, so the screenshots could not be *visually* inspected by the author. Verification is therefore structural and programmatic (DOM content, fonts applied, geometry, zero errors), not aesthetic. A human design review of the PNGs is required before sign-off.
- Contrast ratios quoted below are **computed analytically** (WCAG relative-luminance formula), not measured with an audit tool; no screen-reader or assistive-technology testing was performed on static prototypes.
- Typography relies on OS font stacks (Georgia / Segoe UI / Consolas). Ratios and line breaks may differ slightly on macOS/Linux.
- Prototypes are single static screens; hover/focus behaviour is styled but interactions are intentionally inert.

---

## 2. Concept A — Heritage Private Banking

**Prototype:** `concept-a-heritage/index.html`

### Philosophy
Quiet confidence of an established private bank: ivory paper, deep-umber sidebar, serif display type with old-style figures, bronze accents and hairline rules. Nothing floats; hierarchy comes from rules, weight and whitespace — trust through restraint. "Old money, not old-fashioned."

### Design tokens

| Token group | Values |
| --- | --- |
| Page background | `#F6F3EC` ivory |
| Surfaces | Card `#FFFFFF`; tinted well `#F1EDE2`; bar track `#F1EDE2` |
| Sidebar | `#221D15` deep umber; resting nav `#B9AE97`; active bg `#2E2719`; active text `#F1EAD8`; active rule `#A98A54` |
| Text | Ink `#1F1B13` (≈15.5:1); body `#3A342A`; muted `#6E6657` (≈5.1:1); faint `#766E5D` (≈4.6:1) |
| Rules | Hairline `#E4DDCB`; strong `#C9BFA6` |
| Accent | Bronze `#7A5C2E` (button, ≈5.8:1 w/ `#FBF7EC` text); hover `#64502C`; text-bronze `#6F5730` (≈6.2:1); soft `#F3EBDC` |
| Semantic | Satisfied `#2E6B4F`/`#EAF3EE` (5.6:1); attention `#8F5E12`/`#F9EFD9` (4.6:1); critical `#8C3A32`/`#F7E8E5` (6.4:1); info `#44546A`/`#ECF0F4`; pending `#7A7264`/`#F1EDE2` — **every state also carries a glyph + label** |
| Typography | Display/body headings: Georgia (old-style numerals give natural heritage character). Body/UI: Segoe UI. Eyebrows/labels: 10.5px/700 uppercase, 0.18–0.24em tracking |
| Hierarchy | H1 33px serif · card title 17px serif · body 14px · meta 11.5–12px |
| Spacing | 8px base; page pad 36–40px; card pad 20–24px; section gap 20px; KPI gap 20px |
| Radius | 2px everywhere (crisp edges) |
| Shadows | None — elevation via hairlines only |
| Buttons | Accent bronze (primary CTA) · Ink `#1F1B13` (confirming actions) · Outline hairline (secondary); uppercase 11.5px letterspaced; 44px tall |
| Cards | White, 1px hairline, 2px radius; serif title + hairline header divider |
| Forms | Square controls, 1px hairline, ink focus outline + bronze focus ring |
| Tables/rows | Hairline dividers, 13px row padding, sentence case |
| Badges | Rectangular (2px), 9.5px/700 uppercase, glyph + colour + tint |
| Sidebar | 248px, umber; small-caps nav; active = bronze 2px bar; brand = tracked serif "HAVEN" |
| Header | 64px paper bar, hairline bottom; small-caps context crumb + serif page name; bell with red dot; round bronze-tint avatar |
| Icons | 1.5px stroke, muted bronze-grey |

### Layout decisions
Classic symmetric composition: dark umber sidebar anchors the left; the ivory canvas uses a 3-up KPI band and a 1fr/350px content split (journey + checklist left; next-step + Ask Haven right). The bronze CTA is the only saturated element on the page — the deliberate focal point.

### Strengths
- Maximum institutional trust and gravitas; distinctly "bank", not "SaaS".
- Serif numerals + ivory/bronze feel premium without gradients or shadows.
- Hairline system is cheap to render, prints well, ages gracefully.
- Extends naturally to formal documents (letters, statements, PDFs).

### Weaknesses
- Warm greys reduce contrast headroom (muted/faint are close in tone).
- Serif-first identity can read conservative to younger retail applicants.
- 2px radius + hairlines demand disciplined alignment; sloppy spacing is very visible.
- Dark sidebar + ivory page is a familiar private-banking trope — less distinctive than B/C.

### Accessibility notes
- All primary text ≥4.5:1; bronze button text 5.8:1; every status pairs glyph + label with colour (never colour alone).
- 2px bronze outline focus states; uppercase labels still screen-read normally.
- Watch-outs: small 9.5px badge type (AA-passing colour but tiny); consider 10.5px minimum in production.

---

## 3. Concept B — Contemporary Premium Finance

**Prototype:** `concept-b-contemporary/index.html`

### Philosophy
Engineered, quietly confident fintech: cool paper with a green cast, an evergreen-black sidebar, a single emerald accent, tabular data discipline and segmented progress. "Mercury-grade polish without a generic SaaS silhouette." Everything is dense, aligned and intentional.

### Design tokens

| Token group | Values |
| --- | --- |
| Page background | `#F4F5F2` cool paper |
| Surfaces | Card `#FFFFFF`; emerald-tinted well `#F2FAF7` |
| Sidebar | `#0D1712` evergreen-black; hover/active bg `#17251E`; resting nav `#97A39C` (7:1); active text `#FFFFFF`; active bar `#2FBF8F` |
| Text | Ink `#131A16` (≈15:1); body `#2A332E`; muted `#5F6B64` (≈5.1:1); faint `#65706A` (≈4.7:1) |
| Rules | Hairline `#E4E7E2`; strong `#C8CEC7` |
| Accent | Emerald `#0E7A55` (button, 5.3:1 w/ white); hover `#0B5F42`; bright `#2FBF8F` (dark surfaces); tint `#E2F3EC`; text `#0B5E40` (6.8:1) |
| Semantic | Satisfied `#0B5E40`/`#E2F3EC`; attention `#8A5A10`/`#FBF3DF` (5.4:1); critical `#A03027`/`#FBEAE7` (6.1:1); info `#3D4844`/`#EEF1EE`; pending `#5F6B64`/`#EFF1ED` — **every state carries glyph + label** |
| Typography | UI/display: Segoe UI Variable Text / Segoe UI (800 display, -0.02em); filenames/dates: Cascadia Mono / Consolas; tabular numerals (`font-variant-numeric`) on all figures |
| Hierarchy | H1 28px/800 · KPI value 30px/800 · card title 15.5px/700 · body 13–14px · meta 11.5–12.5px |
| Spacing | 8px base; page pad 32px; card pad 20–22px; gaps 16px |
| Radius | Cards 14px; controls 10px; pills 999px (bounded — no balloon shapes) |
| Shadows | One tier only: `0 1px 2px/3px rgba(13,23,18,.06/.05)` on hover/interactive |
| Buttons | Emerald (primary CTA) · Evergreen ink (confirming) · White outline (secondary); 42px tall, 13.5px/600 |
| Cards | White, hairline, 14px radius, flat; header title + muted sub |
| Forms | 10px radius controls, hairline borders, emerald focus ring |
| Tables/rows | Hairline dividers; leading status tiles (38px, 11px radius); mono filenames |
| Badges | Pills, 10px/700, glyph + colour + tint |
| Sidebar | 248px evergreen-black; emerald brand tile; 13px/600 nav; active = bright-mint bar + white text; unread count pill; rounded user card |
| Header | 60px white bar, hairline; breadcrumb 13px; bell with "1" counter; circular emerald-tint avatar |
| Icons | 1.75px stroke |

### Layout decisions
Same IA, engineered feel: KPI band with in-card progress bars (60% emerald, 5/5 complete), a **segmented journey rail** (filled segments to the current stage; current node gets an emerald ring + soft halo), checklist rows with rounded status tiles and mono filenames, and an emerald-tinted Ask Haven bar. The emerald CTA and the segmented rail form the focal pair.

### Strengths
- Most "product-ready" of the three: reads like a premium bank's real digital channel.
- Tabular numerals + mono metadata give genuine financial-data credibility.
- Single accent keeps dashboards calm even at high density — scales to Officer/Processor tables.
- Segmented progress language extends to every screen (tracker, queue, checklists).

### Weaknesses
- Green-on-paper identity is closer to current fintech fashion — less unique than C.
- 14px radii + pills can drift "consumer app" if applied carelessly (bounded by the token spec).
- Flat, hairline-led surfaces need exact spacing discipline to avoid feeling spartan.

### Accessibility notes
- All text ≥4.5:1 (faint tier AA-tuned); emerald button 5.3:1; counters rely on number + dot, not colour alone.
- Emerald focus outlines; the current-stage halo pairs ring + label + position.
- Watch-outs: bright mint `#2FBF8F` is dark-surface-only; never use it as text on light backgrounds.

---

## 4. Concept C — Editorial Financial Experience

**Prototype:** `concept-c-editorial/index.html`

### Philosophy
A financial broadsheet: newsprint paper, expressive serif display, strong ink rules instead of boxes, numbered chapters, mono figures, one oxblood accent. The dashboard reads like a well-set financial page — authored, calm, memorable — while every control stays practical.

### Design tokens

| Token group | Values |
| --- | --- |
| Page background | `#FAF9F5` newsprint |
| Surfaces | Panels `#FFFFFF` (rare); paper well `#F4F1E8` |
| Sidebar | Paper with **2px ink rule**; nav text `#2E2B23`; active = `#F4F1E8` bg + 3px oxblood inset bar + oxblood number |
| Text | Ink `#17150F` (≈15:1); body `#2E2B23`; muted `#6B675E` (≈5.3:1); faint `#736E63` (≈4.8:1) |
| Rules | Strong `#17150F` (2px section rules, masthead rule); hairline `#DDD8CC` |
| Accent | Oxblood `#7D2A22` (text 9:1); deep `#671F19` (button, 11:1 w/ paper text); tint `#F5E7E4` |
| Semantic | Satisfied `#33604A` (6.8:1, "✓"); attention `#8F5A12` ("❱"); critical `#8C3226` ("×"); info `#3E4E5C` ("●"); pending `#6B675E` ("—") — glyph prefixes are part of the status component |
| Typography | Display: Georgia (40px greeting, 23px pull-quote); figures: Consolas (tabular money/dates); labels: 9.5–10px/700 uppercase, 0.2–0.28em tracking; body: Segoe UI 13.5–14px |
| Hierarchy | H1 42px serif (em-italic on the name) · figure values 24–27px · section titles 18px serif with "¶ n" markers |
| Spacing | 8px base; page pad 34–40px; generous 30–40px section rhythm |
| Radius | 0 everywhere |
| Shadows | None — the 2px ink rules do all elevation work |
| Buttons | Oxblood solid (primary CTA) · Ink solid (confirming) · Ink outline (ghost); 46px tall, uppercase 11px tracked |
| Cards | **Replaced by ruled sections**: 2px top rule + hairlines; KPIs form a "figures strip" of three ruled cells |
| Forms | Square, 1px ink borders, oxblood focus outline |
| Tables | True ledger table: small-caps header row with ink rule; serif item names; mono files/dates; right-aligned status |
| Status | Text-first small-caps status with glyph; boxed variant with 1px border |
| Sidebar | Paper index: numbered items (01–05) with hairline separators; serif user block; 2px rule boundaries |
| Header | Masthead: small-caps crumb, oxblood separator, "1 new" text counter, square ink avatar; 2px rule below |
| Icons | 1.75px stroke, used sparingly (bell, logout, CTA plus) |

### Layout decisions
Deliberate asymmetry: the greeting grid is 7fr/4fr with the CTA sitting at the baseline end; the KPI band is a single ruled strip (not three cards); the left column carries the journey as a **numbered chapter list** and the checklist as a **ledger table**; the right column is a lower, oxblood-ruled pull-quote block ("All documents satisfied") plus a footnote-style Ask Haven entry. Whitespace is the main design material.

### Strengths
- The most distinctive and memorable direction; instantly reads "premium editorial", nothing generic.
- Typography-first hierarchy gives the strongest scannability of key figures.
- Ruled-ledger presentation is a natural fit for financial data and tables.
- Zero radius/zero shadow is extremely cheap to build consistently.

### Weaknesses
- Highest implementation risk: expressive serif layouts are harder to keep disciplined across 15 screens and three roles.
- Big serif display sizes consume vertical space — dense ops screens (Processor queue) need careful adaptation.
- Emotional register is "publication"; some users may expect a warmer app feel.
- Glyph-based statuses need a strict component contract so glyphs never become decoration.

### Accessibility notes
- All text ≥4.5:1 after the AA tuning pass; oxblood/ink rules carry structure independent of colour.
- Statuses always render glyph + word; current-stage uses bar + bold + position, not colour alone.
- Watch-outs: the 42px greeting must not push KPIs below the fold at smaller laptop heights (1366×768 needs a size step-down); decorative "¶"/numbered markers are `aria-hidden`.

---

## 5. Cross-cutting accessibility commitments (all concepts)

- **Never colour alone:** every application/document status pairs a glyph (✓ ❱ × ● —) with a text label and a tinted surface; the journey tracker encodes state with fill, ring, position and label.
- Contrast targets: body/muted ≥4.5:1, large display ≥3:1, button text ≥4.5:1 — analytically verified per token table above.
- Visible `:focus-visible` outlines on every interactive element (2px accent).
- Semantic HTML in all prototypes (nav/main/section/ol/table, `aria-current`, labelled buttons, notification count in accessible name).
- Respects OS font sizing (rem-ready token scale); no animated/garish effects (nothing to reduce).

---

## 6. Suitability for a mortgage platform

| Criterion | A — Heritage | B — Contemporary | C — Editorial |
| --- | --- | --- | --- |
| Institutional trust | ★★★★★ | ★★★★☆ | ★★★☆☆ |
| Modern premium feel | ★★★☆☆ | ★★★★★ | ★★★★☆ |
| Data-table excellence (Officer/Processor) | ★★★★☆ | ★★★★★ | ★★★★☆ |
| Distinctiveness / memorability | ★★★☆☆ | ★★★☆☆ | ★★★★★ |
| Implementation risk across 15 screens | Low | Low | Medium |
| Retail-applicant approachability | ★★★☆☆ | ★★★★★ | ★★★★☆ |
| Accessibility headroom | ★★★★☆ | ★★★★★ | ★★★★☆ |

---

## 7. Extending each concept to the three roles

A single design language across roles is mandatory (only role *accents* differ).

- **Applicant (teal/emerald-led, guidance-heavy):** as prototyped. Journey, checklists and guidance cards dominate.
- **Mortgage Officer:** A: add a **deep indigo-grey "ledger review" accent** for assigned-queue columns and the exception-review panel (bronze/ink otherwise untouched); B: an indigo `#3D4844`-family accent on queue metrics with the emerald system intact; C: exception review becomes an annotated "case file" — oxblood pull-rules with the ledger table carrying validation history.
- **Processing Team:** A: ink-first tables, bronze advance actions; B: queue table with segmented stage bars per row and emerald advance CTAs (the strongest fit — this concept was effectively designed around such tables); C: processing queue as a front-page "market column" — mono figures, ruled rows, ink advance buttons.
- Shared shell (sidebar/header/KPIs/badges) is identical per concept; only the accent hue and density tuning change per role.

---

## 8. Advisory recommendation

**Recommended: Concept B — Contemporary Premium Finance**, with Concept A as a strong runner-up.

Reasons:
1. **Best fit for the product's actual workload.** Haven's screens are data-dense (queues, checklists, audit trails). B's tabular numerals, mono metadata, segmented progress and single-accent discipline were designed for exactly that, and it keeps 15 screens consistent with the least effort.
2. **Premium without risk.** It reads as a genuine bank channel (not a generic SaaS dashboard) while avoiding the implementation risk that C's expressive editorial system carries across three roles.
3. **Strongest accessibility headroom** — cool paper + emerald gives the widest AA margins, and its semantic colours are the most differentiated.
4. **Extends cleanly per role** with one accent swap, satisfying the "one design language for all roles" rule.

When to choose otherwise: choose **A** if the product owner prioritises institutional gravitas and formal document aesthetics above modern feel; choose **C** if differentiation is the priority and the team accepts higher implementation discipline across the remaining screens.

*Per the brief, this recommendation is advisory — the product owner selects the direction before any implementation begins.*

---

## 9. Deliverables inventory

```
docs/design-exploration/
├── concept-a-heritage/index.html          (self-contained, no dependencies)
├── concept-b-contemporary/index.html      (self-contained, no dependencies)
├── concept-c-editorial/index.html         (self-contained, no dependencies)
├── DESIGN_COMPARISON.md                   (this document)
└── screenshots/
    ├── concept-a-heritage-1440x900-viewport.png
    ├── concept-a-heritage-1440x900-full.png
    ├── concept-a-heritage-1024x768.png
    ├── concept-b-contemporary-1440x900-viewport.png
    ├── concept-b-contemporary-1440x900-full.png
    ├── concept-b-contemporary-1024x768.png
    ├── concept-c-editorial-1440x900-viewport.png
    ├── concept-c-editorial-1440x900-full.png
    ├── concept-c-editorial-1024x768.png
    └── verification-results.json          (content-parity + error checks)
```

**Production impact:** none. No files under `frontend/` (or any production area) were created or modified; the prototypes are standalone HTML with zero dependencies, so no package or config changes were introduced. The existing test suite remains the definitive untouched-production check (run at review time; expected: 53/53 passing).

**Discovered pre-existing issue (reported, not fixed — out of scope for this non-destructive task):** while re-running the untouched frontend test suite as a quality gate, the render test for the applicant dashboard was found to be **intermittently flaky** (`getByRole("link", { name: "Start a new application" })` occasionally finds no accessible name). Root cause: the dashboard's primary CTA (and several other CTAs) nest a `<button>` (the shared `Button` component) inside a react-router `<Link>` (`<a>`) — invalid interactive-content nesting that makes accessible-name computation unstable in the test environment. Recommended fix when the chosen concept is implemented: flatten CTAs to a link styled as a button (or `Button` rendered as an `<a href>`), then re-verify the suite. No prototype here repeats that pattern — all prototype CTAs are `<a class="btn …">` with direct text content.
