---
name: classpulse-ui-design
description: Use for every ClassPulse UI task, including creating, editing, or reviewing frontend pages, layouts, dashboards, tables, modals, forms, components, styles, and visual design.
---

# ClassPulse UI Design System

Apply this system whenever working on ClassPulse user interfaces. Preserve the existing product behavior and accessibility while maintaining strict visual parity between light and dark themes.

## Visual Identity

- Use a Linear-, Stripe-, and Notion-inspired modern SaaS aesthetic.
- Keep the interface calm, authoritative, crisp, and free of visual clutter.
- Support light and dark modes consistently across every screen and state.
- Prefer semantic theme tokens. Never use light-only raw colors such as `bg-white` or `text-gray-900` without semantic tokens or corresponding `dark:` styles.

## Color Tokens: Ivy Emerald & Warm Stone

Use these exact values when defining or consuming the theme tokens. Canonical utilities: `bg-canvas`, `bg-surface`, `bg-elevated`, `bg-subtle`, `border-line`, `bg-brand`, `bg-brand-soft`, `text-pulse`, `text-pulse-text`, `bg-pulse-soft`, `text-ink-primary`, `text-ink-secondary`, `text-ink-muted`, `shadow-card`.

### Light Mode (`:root`) — Warm Alabaster & Stone

| Token | Value |
| --- | --- |
| Canvas | `#FAF9F6` |
| Surface | `#FFFFFF` |
| Elevated | `#FFFFFF` |
| Subtle | `#F3F2EE` |
| Border | `#E7E5E4` |
| Primary | `#059669` (Emerald 600) |
| Primary hover | `#047857` (Emerald 700) |
| Brand text | `#047857` — small brand-colored TEXT uses this, not Primary (Primary as text is 3.58:1, fails AA) |
| Brand soft | `rgba(5, 150, 105, 0.09)` |
| Pulse accent | `#D97706` (Warm Amber 600 — live indicators, active term badges) |
| Pulse text | `#92400E` — small pulse-colored TEXT uses this, not the accent (accent as text is 3.03:1 on canvas, fails AA; 800 shade is 6.7:1) |
| Pulse soft | `rgba(217, 119, 6, 0.13)` |
| Text primary | `#1C1917` |
| Text secondary | `#57534E` |
| Text muted | `#6F6A64` (WCAG AA 4.78:1 on subtle) |
| Card shadow | `0 1px 3px 0 rgba(28, 25, 23, 0.05), 0 1px 2px -1px rgba(28, 25, 23, 0.04)` |

### Dark Mode (`.dark`) — Deep Obsidian Stone

| Token | Value |
| --- | --- |
| Canvas | `#0C0A09` |
| Surface | `#1C1917` |
| Elevated | `#292524` |
| Subtle | `#231F1D` |
| Border | `#292524` |
| Primary | `#10B981` (Emerald 500) |
| Primary hover | `#34D399` (Emerald 400) |
| Brand text | `#10B981` — same as Primary in dark (7.79:1, passes) |
| Brand soft | `rgba(16, 185, 129, 0.15)` |
| Pulse accent | `#FBBF24` (Warm Champagne Gold) |
| Pulse text | `#FBBF24` — same as the accent (passes AA on every surface) |
| Pulse soft | `rgba(251, 191, 36, 0.15)` |
| Text primary | `#FAFAF9` |
| Text secondary | `#A8A29E` |
| Text muted | `#96908A` (WCAG AA 4.81:1 on elevated) |
| Card shadow | `none` |

### Semantic Status Pills

Keep status meaning consistent across platforms and themes:

| Status | Light mode | Dark mode |
| --- | --- | --- |
| Present / Paid / Active | `bg-[#ECFDF5] text-[#047857]` | `dark:bg-emerald-500/15 dark:text-[#34D399]` |
| Late / Pending / Partial | `bg-[#FFFBEB] text-[#B45309]` | `dark:bg-amber-500/15 dark:text-[#FBBF24]` |
| Absent / Overdue / Failed | `bg-[#FEF2F2] text-[#B91C1C]` | `dark:bg-red-500/15 dark:text-[#F87171]` |

Use these semantic treatments for status labels and pills; do not communicate status with color alone.

## Elevation

- Light mode: subtle card shadow (`shadow-card` = `0 1px 3px 0 rgba(28, 25, 23, 0.05), 0 1px 2px -1px rgba(28, 25, 23, 0.04)`) with a `1px solid #E7E5E4` border.
- Dark mode: no drop shadows (`--card-shadow: none`); elevate with `1px solid #292524` borders and stepped surface brightness.
- Step surface brightness through `#0C0A09` (canvas), `#1C1917` (surface), and `#292524` (elevated).
- Use the subtle token for restrained fills and hover states, not as a substitute for the canvas.

## Typography and Numbers

- Use Plus Jakarta Sans for headings, with `font-semibold` or `font-bold` and `tracking-tight`.
- Use Inter for body and UI text.
- Apply `tabular-nums` (`font-variant-numeric: tabular-nums`) to all roll numbers, student IDs, percentages, dates, and fee amounts.
- Keep hierarchy clear and avoid unnecessary font sizes or weights.

## Component Standards

- Table headers use `bg-subtle/60`, uppercase styling, and `11px` text.
- Table rows use `divide-y` with hairline dividers.
- Inputs are accessible, `rounded-lg`, and paired with explicit labels.
- Use skeleton loaders while content is loading and clear, helpful empty states when no content exists.
- Use a subtle `animate-ping` live indicator only for data that is genuinely real-time; never imply live updates otherwise.
- Preserve keyboard navigation, visible focus, accessible names, and readable contrast in both themes.

## Implementation Checklist

Before finishing a UI change:

1. Check both light and dark appearances, including hover, focus, disabled, loading, error, and empty states that the component supports.
2. Use semantic tokens and the established palette instead of introducing another color system.
3. Check that numeric identifiers and measurements use tabular numerals.
4. Keep status meaning understandable without relying on color alone.
5. Follow the repository's existing framework and component patterns; do not add unrelated UI or dependencies.
