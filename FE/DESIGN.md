---
name: Three Knight — Bastion Monolith
description: Bastion Monolith architectural surfaces, crisp structural borders, chamfered Obsidian/Cobalt CTAs, and high-contrast operational precision for Three Knight smart self-storage in Vietnam.
colors:
  vault-obsidian: "#18181B"
  vault-obsidian-hover: "#27272A"
  command-cobalt: "#2563EB"
  command-cobalt-bright: "#3B82F6"
  command-cobalt-deep: "#1D4ED8"
  bastion-canvas: "#ECEEF2"
  bastion-muted: "#F4F5F8"
  pure-surface: "#FFFFFF"
  bastion-border: "#D4D7DF"
  bastion-hairline: "#E4E6EC"
  deep-ink: "#09090B"
  body-slate: "#3F3F46"
  steel-muted: "#71717A"
  night-shift-pitch: "#09090B"
  night-card: "#121216"
  night-surface: "#18181B"
  night-elevated: "#27272A"
  night-ink: "#F4F4F5"
  night-muted: "#A1A1AA"
  status-available-text: "#059669"
  status-available-bg: "#ECFDF5"
  status-available-border: "#A7F3D0"
  status-occupied-text: "#4F46E5"
  status-occupied-bg: "#EEF2FF"
  status-occupied-border: "#C7D2FE"
  status-reserved-text: "#D97706"
  status-reserved-bg: "#FFFBEB"
  status-reserved-border: "#FDE68A"
  status-overdue-text: "#DC2626"
  status-overdue-bg: "#FEF2F2"
  status-overdue-border: "#FECACA"
typography:
  display:
    fontFamily: "Archivo, \"Be Vietnam Pro\", -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 900
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Archivo, \"Be Vietnam Pro\", -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Archivo, \"Be Vietnam Pro\", -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.015em"
  body:
    fontFamily: "\"Be Vietnam Pro\", -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "\"Be Vietnam Pro\", -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.06em"
  mono:
    fontFamily: "\"JetBrains Mono\", ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.04em"
    fontFeature: "tnum"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.vault-obsidian}"
    textColor: "{colors.pure-surface}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "{colors.vault-obsidian-hover}"
    textColor: "{colors.pure-surface}"
  button-operational:
    backgroundColor: "{colors.command-cobalt}"
    textColor: "{colors.pure-surface}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  button-operational-hover:
    backgroundColor: "{colors.command-cobalt-deep}"
    textColor: "{colors.pure-surface}"
  button-secondary:
    backgroundColor: "{colors.pure-surface}"
    textColor: "{colors.deep-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  input-field:
    backgroundColor: "{colors.pure-surface}"
    textColor: "{colors.deep-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "8px 12px"
  select-trigger:
    backgroundColor: "{colors.pure-surface}"
    textColor: "{colors.deep-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 14px"
  card-panel:
    backgroundColor: "{colors.pure-surface}"
    textColor: "{colors.deep-ink}"
    rounded: "{rounded.xl}"
    padding: "20px"
  badge-available:
    backgroundColor: "{colors.status-available-bg}"
    textColor: "{colors.status-available-text}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  badge-occupied:
    backgroundColor: "{colors.status-occupied-bg}"
    textColor: "{colors.status-occupied-text}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  badge-reserved:
    backgroundColor: "{colors.status-reserved-bg}"
    textColor: "{colors.status-reserved-text}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  badge-overdue:
    backgroundColor: "{colors.status-overdue-bg}"
    textColor: "{colors.status-overdue-text}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  nav-item-active:
    backgroundColor: "{colors.vault-obsidian}"
    textColor: "{colors.pure-surface}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
---

# Design System: Three Knight — Bastion Monolith

## Overview

**Creative North Star: "Bastion Monolith"**

Three Knight looks and behaves like a modern, climate-controlled storage facility translated into software: engineered monochrome planes, crisp `1px` structural borders, chamfered action triggers (`bastion-chamfer-sm`), and unmistakable operational signals. Across both customer self-service and multi-facility staff, manager, and administrator consoles, the interface stays clinical, calm, and high-contrast so physical-world tasks—verifying a QR Gate Pass, reading a 6-digit PIN, reconciling a security deposit, or auditing an inspection—never compete with visual noise. Original brand assets (`BrandLogo.jsx`, `ThreeKnightLogo.jsx`, `favicon.svg`) are preserved untouched.

Customer discovery and authentication routes introduce a quiet brushed-metal WebGL atmosphere behind structured surfaces, grounding the brand in physical steel and security without sacrificing legibility. Operational routes (Staff, Manager, Admin, Billing, and Access Control) strip that atmosphere away completely into solid neutral canvases (`#ECEEF2`) and a high-contrast Night Shift dark mode (`#09090B` canvas / `#121216` card / `#18181B` elevated surface) built for on-site lighting and long shifts. Loud promotional banners, neon gradients, and playful cartoon illustrations are explicitly rejected across the entire product.

**Key Characteristics:**
- Machined monochrome foundation (`#09090B` ink on `#FFFFFF` cards over an `#ECEEF2` Bastion Canvas with `#D4D7DF` structural borders) and full high-contrast Night Shift dark mode inversion (`#09090B` / `#121216` / `#18181B`).
- Command Cobalt (`#2563EB` / `#3B82F6`) reserved strictly for operational states, focus rings, active navigation indicators, and high-trust administrative controls.
- Border-first flat surfaces at rest (`1px` structural hairlines), keeping diffused elevation exclusively for floating overlays and dropdowns.
- Bilingual Vietnamese and English (`vi` / `en`) typographic discipline pairing `Archivo` display headings, `Be Vietnam Pro` UI body, and `JetBrains Mono` (`tabular-nums`) for unit codes, PINs, and VND currency figures.

## Colors

A disciplined monochrome ink-and-silver system punctuated by Command Cobalt for operational precision and four locked semantic hues for unit and billing status.

### Primary
- **Vault Obsidian** (`#18181B`): Primary brand ink, customer-facing primary actions (Register, active PIN Code tab, active language pill), header wordmark emblem, and dark-mode card surfaces. In Night Shift mode, primary solid buttons invert cleanly to bright off-white (`#F4F4F5`) with `#18181B` ink.
- **Vault Obsidian Hover** (`#27272A`): Hover state for monochrome primary actions, dark-mode borders, and elevated dark pills.

### Secondary
- **Command Cobalt** (`#2563EB`): Operational accent used for active navigation indicators, focus rings, selected dropdown options, primary dark-mode CTAs, and interactive links.
- **Command Cobalt Bright** (`#3B82F6`): Dark-mode hover/accent cobalt for borders, icons, and active tab highlights on `#09090B`/`#18181B` surfaces.
- **Command Cobalt Deep** (`#1D4ED8`): Hover and pressed states for operational blue triggers in light mode.

### Tertiary
- **Available Emerald** (`#059669` text on `#ECFDF5` surface with `#A7F3D0` border): Ready-to-rent units, active facilities, passed inspections, and settled payments. Inverts to `#6EE7B7` text over translucent emerald (`rgba(6, 78, 59, 0.6)`) in Night Shift mode.
- **Occupied Indigo** (`#4F46E5` text on `#EEF2FF` surface with `#C7D2FE` border): Occupied storage units, active agreements, and assigned tasks. Inverts to `#A5B4FC` over translucent indigo (`rgba(49, 46, 129, 0.6)`).
- **Reserved Amber** (`#D97706` text on `#FFFBEB` surface with `#FDE68A` border): Reserved units, pending inspections or approvals, missing CCCD/phone notices, and maintenance states. Inverts to `#FCD34D` over translucent amber (`rgba(120, 53, 15, 0.6)`).
- **Overdue Crimson** (`#DC2626` text on `#FEF2F2` surface with `#FECACA` border): Delinquent rent, locked PIN access warnings, negative deposit debt, and destructive actions. Inverts to `#FDA4AF` over translucent crimson (`rgba(136, 19, 55, 0.6)`).

### Neutral
- **Bastion Canvas** (`#ECEEF2`) & **Bastion Muted** (`#F4F5F8`): Default light-mode page canvas and nested control/table-header surfaces across customer, staff, and operations routes.
- **Pure Surface** (`#FFFFFF`): Card interiors, form controls, tables, and modal backgrounds.
- **Bastion Border** (`#D4D7DF`) & **Bastion Hairline** (`#E4E6EC`): Crisp `1px` structural borders separating cards, filter bars, table cells, and inputs.
- **Deep Ink** (`#09090B`): High-contrast primary headings and body copy in light mode.
- **Body Slate** (`#3F3F46`) & **Steel Muted** (`#71717A`): Secondary descriptions, table metadata, helper captions, and inactive navigation links.
- **Night Shift Pitch** (`#09090B`), **Night Card** (`#121216`), **Night Surface** (`#18181B`), **Night Elevated** (`#27272A`), **Night Ink** (`#F4F4F5`), **Night Muted** (`#A1A1AA`): Full system-wide dark palette triggered by the header Night Shift toggle for zero washed-out contrast during evening operations.

### Named Rules
**The Status-Only Chroma Rule.** Beyond Vault Obsidian and Command Cobalt, chromatic color exists solely to communicate operational state (Available, Occupied, Reserved, Overdue). Never use emerald, amber, indigo, or crimson purely for marketing decoration.

**The Night Shift Inversion Rule.** Every light surface, border, ink, and status pill must carry an explicit Night Shift counterpart (`#09090B` canvas, `#18181B` card, `#27272A` hairline, `#F4F4F5` primary ink) that preserves WCAG 2.1 AA contrast without muddy gray washes.

## Typography

**Display & Headline Font:** `Archivo` (`font-display`, with `"Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif` fallback)
**Body & UI Font:** `Be Vietnam Pro` (with `-apple-system, BlinkMacSystemFont, sans-serif` fallback)
**Label / Mono Font:** `JetBrains Mono` (with `ui-monospace, SFMono-Regular, Menlo, monospace` fallback) and OpenType `tabular-nums`

**Character:** Engineered industrial clarity. `Archivo` brings tight, architectural weight to headings while `Be Vietnam Pro` renders dense Vietnamese diacritics and English UI labels cleanly at compact operational sizes (`11px–14px`), and `JetBrains Mono` anchors every unit code, PIN, timestamp, and VND figure.

### Hierarchy
- **Display** (`800` ExtraBold, `24px–30px` / `1.5rem–1.875rem`, `1.2` line-height, `-0.025em` tracking): Customer page titles and primary section headers (`CustomerHome`, portal hero titles).
- **Headline** (`700` Bold, `24px–30px` fluid `clamp(24px, 2.3vw, 30px)`, `1.3` line-height, `-0.03em` tracking): Admin and Manager console page headers and primary KPI metric readouts.
- **Title** (`600–700` SemiBold/Bold, `15px–18px` / `0.9375rem–1.125rem`, `1.4` line-height, `-0.015em` tracking): Card titles, modal headers, panel headings, and unit titles.
- **Body** (`400–500` Regular/Medium, `12px–14px` / `0.75rem–0.875rem`, `1.5` line-height): Standard copy, table rows, form values, and alert banner copy. Keep explanatory paragraphs within `60–72ch`.
- **Label** (`700` Bold, `10px–11px` / `0.625rem–0.6875rem`, `1.2` line-height, `0.06em–0.12em` tracking, uppercase for eyebrows and sidebar group headers): Navigation group headings, table column headers, eyebrows, and compact status pills.
- **Mono / Tabular** (`600` SemiBold, `12px` / `0.75rem`, `tabular-nums`): Unit codes (`A-101`), 6-digit PINs, QR verification tokens, invoice numbers, and VND currency figures so columns align vertically.

### Named Rules
**The Tabular Figures Rule.** All unit codes, PIN codes, currency totals (VND), occupancy percentages, and table counts must use `font-variant-numeric: tabular-nums` so numbers never jitter during live SignalR updates or table scans.

**The Bilingual Tolerance Rule.** Layouts and buttons must never clip or wrap awkwardly when switching between English (`ENG`) and longer Vietnamese (`VIE`) strings with stacked diacritics; reserve at least 15–20% horizontal breathing room on pills, tabs, and table headers.

## Layout

Three Knight Storage separates its spatial architecture cleanly by user context:

- **Customer Self-Service Shell:** Centered max-width layout (`1280px` sticky `64px` topbar and footer; `1152px` / `max-w-6xl` primary content container) with `16px` mobile horizontal padding expanding to `24px` on `sm+` viewports. Search and filter panels use a 12-column responsive grid (`4 / 3 / 3 / 2` on `lg`, 2 columns on `sm`, stacked on mobile).
- **Manager & Operations Shell:** Persistent `268px` dark-zinc left sidebar (`240px` between `1024px` and `1279px`, collapsing to a `280px` accessible modal drawer below `1024px`) paired with a sticky topbar (`64px–78px`) and fluid workspace. KPI grids render 4 columns at `≥1280px`, 2 columns below `1280px`, and stack cleanly on small mobile viewports (`<640px`), while two-column insight grids (`1.1fr 1fr`) collapse to a single column below `1280px`.
- **Admin Governance Shell:** Full-width top-navigation layout (`64px` sticky white topbar with centered horizontal links and active `2px` cobalt bottom indicator), removing the left sidebar so wide governance tables, audit diffs, and pricing matrices use the full viewport width.
- **Spacing Rhythm:** Built on a compact `4px` base unit (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`). Dense operational controls use `8px–12px` internal gaps; major section stacks use `24px` (`space-y-6`).

## Elevation & Depth

Surfaces are **border-first and flat at rest**. Depth across Three Knight Storage comes from crisp `1px` structural borders (`#E4E4E7` / `#E2E8F0` in light mode; `#27272A` in Night Shift mode) and clean tonal contrast between the Brushed Silver canvas (`#F2F3F5`) and Pure Surface cards (`#FFFFFF`), rather than stacked drop shadows. Diffused shadows are reserved strictly for elements that break the document plane—dropdown menus, popovers, dialogs, and active carousel slides—while sticky topbars use frosted translucency (`backdrop-filter: blur(12px–16px)`) when passing over content.

### Shadow Vocabulary
- **Resting Hairline Lift** (`box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03)`): Subtle grounding on sticky topbars, interactive buttons, and pill switchers.
- **Operational Action Shadow** (`box-shadow: 0 3px 7px rgba(54, 89, 223, 0.09)`): Minimal lift beneath Command Cobalt primary buttons in admin/manager consoles.
- **Floating Popover** (`box-shadow: 0 12px 28px rgba(15, 23, 42, 0.10)`): Profile dropdowns and light-mode context menus.
- **Elevated Dropdown / Listbox** (`box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.10), 0 8px 10px -6px rgba(0, 0, 0, 0.10)`): Open `SelectDropdown` menus and modal overlays (`0 10px 25px -5px rgba(0, 0, 0, 0.60)` in Night Shift mode).

### Named Rules
**The Flat-By-Default Rule.** Cards, tables, and filter panels sit flat at rest with a `1px` border. Do not add resting shadows stronger than `shadow-xs` (`0 1px 2px rgba(0,0,0,0.03)`) to static page containers.

**The Atmosphere Boundary Rule.** The brushed-chrome `ShaderMetal` backdrop renders exclusively on customer discovery and authentication routes. Operational portals (Staff, Manager, Admin), Access Control, and Billing always render on a solid neutral canvas (`#F2F3F5` / `#09090B`) for maximum scan speed and contrast.

## Shapes

Form language is machined, restrained, and strictly graduated by container scale—avoiding both raw `0px` brutalism and overly soft consumer bubbles:

- **Compact Badges & Status Tags (`4px` / `rounded-sm`):** Status tags, code chips, and compact metadata badges.
- **Standard Controls (`6px` / `rounded-md`):** Secondary buttons, inputs, tabs, `SelectDropdown` triggers, and inner metric tiles.
- **Primary Containers & Modals (`8px` / `rounded-lg`):** Cards, filter panels, data tables, and dialog shells.
- **Chamfered Primary CTAs (`bastion-chamfer-sm`):** Signature Bastion Monolith clipped-corner primary buttons (`#18181B` light / `#2563EB` dark).
- **Circular / Full Pill (`9999px` radius):** User avatar triggers, the `[ VIE | ENG ]` language switcher capsule, notification count pills, and status indicator dots (`5px–6px`).

## Components

Every primitive follows a **machined and restrained** feel: crisp `1px` framing, unambiguous hover/focus feedback, and instant high-contrast inversion in Night Shift mode.

### Buttons
- **Shape:** Crisp rounded rectangle (`8px` radius).
- **Primary (Customer & Staff):** Solid Vault Obsidian (`#18181B`) with Pure Surface (`#FFFFFF`) text, `12px` bold typography, `8px 14px` padding; hovers to `#27272A`. In Night Shift mode, inverts to `#F4F4F5` background with `#18181B` ink (`#FFFFFF` on hover).
- **Primary Operational (Manager & Admin):** Solid Command Cobalt Ops (`#3659DF`) with white text, `12px` semibold, `12px 16px` padding; hovers to `#294BC6`.
- **Secondary / Outline:** Pure Surface (`#FFFFFF`) with `1px` `#E2E8F0` border and Deep Ink (`#0B1C30`) text; hovers to `#F5F7FD` (or `#27272A` with `#3F3F46` border in Night Shift mode).
- **Focus & Disabled:** Keyboard focus renders a clear `3px` cobalt ring (`#819BFF` with `3px` offset in admin, or `2px` `rgba(59,130,246,0.2)` ring on custom selects). Disabled buttons drop to `50–60%` opacity and disable pointer interaction.

### Chips & Status Badges
- **Style:** Compact `6px`-radius pills (`4px 8px` padding, `10px–11px` bold text) framed by a `1px` semantic border matching their tinted fill.
- **Semantic Variants:** Four locked pairs—Available (Emerald), Occupied (Indigo), Reserved (Amber), and Overdue (Crimson)—each paired with translucent high-contrast dark-mode equivalents so status remains readable at a glance in Night Shift mode.

### Cards / Containers
- **Corner Style:** Smooth architectural corners (`12px–16px` radius).
- **Background:** Pure Surface (`#FFFFFF`) in light mode; `#18181B` (or `#121215` in admin tables/cards) in Night Shift mode.
- **Shadow Strategy:** Flat at rest (`1px` solid `#E4E4E7` / `#E2E8F0` border, optional `0 1px 2px rgba(0,0,0,0.03)` hairline lift); no heavy card shadows.
- **Internal Padding:** `16px` (`p-4`) for compact filter bars, `20px–24px` (`21px–24px`) for metric cards and data panels.

### Inputs / Fields
- **Style:** `40px` height (`h-10`), `12px` radius (`rounded-xl`) on customer forms or `8px` radius on admin search fields, `1px` `#E2E8F0` border over `#FFFFFF` or subtle `#F8FAFC` fill, `12px` medium text.
- **Focus:** Border shifts cleanly to `#18181B` (customer monochrome search) or `#2563EB` with a soft `2px` cobalt halo (`rgba(59, 130, 246, 0.20)`) on `SelectDropdown` controls.
- **Custom Select (`SelectDropdown`):** Auto-flips upward when viewport bottom clearance is under `240px`, supports keyboard navigation, and highlights the selected option with a subtle cobalt tint (`#EFF6FF`) and check icon.

### Navigation
- **Customer Topbar:** Sticky `64px` translucent architectural bar with a `1px` `#D4D7DF` / `zinc-800` bottom border, the original `Three Knight` wordmark (`BrandLogo.jsx` / `ThreeKnightLogo.jsx`), crisp active tab states, and right-aligned utility cluster (Support link, Night Shift toggle, `[ VIE | ENG ]` capsule pill, and avatar dropdown).
- **Manager Sidebar:** `268px` fixed dark-zinc (`#09090B`) rail with `10px` uppercase tracked section labels (`VẬN HÀNH`, `TÀI CHÍNH`), `6px`-radius links highlighting active pages in `#27272A` with a subtle `1px` `#3F3F46` ring, and pulsing rose count pills for pending approvals.
- **Admin Topbar:** `64px` solid white sticky bar with centered horizontal navigation links (`13px` medium) underlined by a crisp `2px` Command Cobalt bar on the active route.

### 3D Coverflow Unit Carousel
Customer unit discovery (`CustomerHome`) replaces generic card grids with a GPU-accelerated, drag-and-keyboard-navigable 3D Coverflow (`coverflow-carousel.tsx`, `rotate=30deg`, `depth=0.35`, `renderRadius=2`). Each slide carries a dark translucent category tag paired with a crisp blue area badge (`m²`) and tabular VND/month pricing metadata.

### Chrome Metal Shader Backdrop
Customer discovery and authentication screens render an interactive, low-speed brushed-chrome WebGL ribbon field (`ShaderMetal`, `#E4E4E7`, `3` ribbons, `speed: 0.35`, `opacity: 0.9` light / `0.25` dark) behind translucent page containers. It is disabled automatically on all operational, billing, and access-control routes.

### Operational Alert & Debt-Lock Banners
Full-width, edge-to-edge alert strips docked immediately beneath the customer header (`role="alert"` / `role="status"`): amber (`#FFFBEB` / `#D97706`) for incomplete Google OAuth CCCD/phone profiles and live SignalR notices; solid crimson (`#E11D48` / `#DC2626` with white ink and high-contrast white CTA button) for overdue PIN-lock warnings and negative deposit debt settlement.

## Do's and Don'ts

### Do:
- **Do** keep cards, filter bars, and data tables flat at rest with `1px` borders (`#E4E4E7` / `#E2E8F0` light, `#27272A` dark) and reserve diffused shadows strictly for floating dropdowns, popovers, and dialogs.
- **Do** use `font-variant-numeric: tabular-nums` on every unit code, 6-digit PIN, VND currency value, invoice count, and occupancy percentage.
- **Do** pair every new light-mode surface, text token, and status badge with an explicit Night Shift (`.dark`) counterpart meeting WCAG 2.1 AA contrast.
- **Do** keep the `ShaderMetal` chrome backdrop restricted to customer browsing and authentication routes, leaving Staff, Manager, Admin, Billing, and Access Control on solid neutral backgrounds.
- **Do** verify every interactive control, navigation tab, and alert banner in both Vietnamese (`VIE`) and English (`ENG`) before shipping.
- **Do** maintain at least `40px` interactive heights and thumb-friendly spacing on mobile for on-site QR Gate Pass, PIN management, and staff inspection views.

### Don't:
- **Don't** introduce loud promotional banners, neon or multi-stop decorative gradients, or playful cartoon illustrations—they break The Architectural Vault identity.
- **Don't** use emerald, amber, indigo, or crimson outside their locked operational status meanings (Available, Reserved/Pending, Occupied, Overdue/Danger).
- **Don't** mix raw unstyled native `<select>` elements where `SelectDropdown` is expected, or omit keyboard focus rings on custom triggers.
- **Don't** stack heavy drop shadows on resting dashboard cards or nest translucent glassmorphism inside operational data tables.
- **Don't** rely on color alone to signal overdue PIN locks or status changes—always pair status hues with explicit icon and bilingual text labels.
