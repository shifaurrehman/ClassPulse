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

## Color Tokens: Academic Indigo & Electric Cyan

Use these exact values when defining or consuming the theme tokens.

### Light Mode (`:root`)

| Token | Value |
| --- | --- |
| Canvas | `#F8FAFC` |
| Surface | `#FFFFFF` |
| Subtle | `#F1F5F9` |
| Border | `#E2E8F0` |
| Primary | `#4F46E5` |
| Primary hover | `#4338CA` |
| Pulse accent | `#0EA5E9` |
| Text primary | `#0F172A` |
| Text secondary | `#475569` |
| Text muted | `#94A3B8` |

### Dark Mode (`.dark`)

| Token | Value |
| --- | --- |
| Canvas | `#090D16` |
| Surface | `#111827` |
| Elevated | `#1E293B` |
| Subtle | `#182234` |
| Border | `#1E293B` |
| Primary | `#6366F1` |
| Primary hover | `#818CF8` |
| Pulse accent | `#38BDF8` |
| Text primary | `#F8FAFC` |
| Text secondary | `#94A3B8` |
| Text muted | `#64748B` |

### Semantic Status Pills

Keep status meaning consistent across platforms and themes:

| Status | Light mode | Dark mode |
| --- | --- | --- |
| Present / Paid / Active | `bg-[#ECFDF5] text-[#047857]` | `dark:bg-emerald-500/15 dark:text-[#34D399]` |
| Late / Pending / Partial | `bg-[#FFFBEB] text-[#B45309]` | `dark:bg-amber-500/15 dark:text-[#FBBF24]` |
| Absent / Overdue / Failed | `bg-[#FEF2F2] text-[#B91C1C]` | `dark:bg-red-500/15 dark:text-[#F87171]` |

Use these semantic treatments for status labels and pills; do not communicate status with color alone.

## Elevation

- Light mode: use a `1px solid #E2E8F0` border with `shadow-sm` to distinguish cards and surfaces.
- Dark mode: remove drop shadows and use `1px solid #1E293B` hairline borders.
- Step surface brightness through `#090D16` (canvas), `#111827` (surface), and `#1E293B` (elevated).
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
