# UI Components

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Frontend designers/developers |
| **Depends on** | The design system skill (`.github/skills/classpulse-ui-design/SKILL.md` — binding) |
| **Feeds** | Both application docs |

## Purpose

The component inventory and the design system both apps render under. **Every UI change follows the ClassPulse UI Design System** (repo rule, see CLAUDE.md); this page is the map, the skill is the law.

## Design system — Ivy Emerald & Warm Stone

| Aspect | Rule |
|---|---|
| Tokens (semantic only) | `bg-canvas` `bg-surface` `bg-elevated` `bg-subtle` `border-line` `bg-brand` `bg-brand-soft` `text-pulse` `bg-pulse-soft` `text-ink-primary/-secondary/-muted` `shadow-card` |
| Light | Warm Alabaster & Stone — canvas `#FAF9F6`, subtle `#F3F2EE`, border `#E7E5E4` |
| Dark | Deep Obsidian Stone — canvas `#0C0A09`, surface `#1C1917`, border `#292524`; **no drop shadows in dark** — stepped surfaces + 1px borders |
| Brand | Emerald `#059669` (light) / `#10B981` (dark); Pulse accent Warm Amber |
| Typography | Plus Jakarta Sans (display, tracking −0.02em) · Inter (body) |
| Numbers | `tabular-nums` on every count, date, percentage |
| Status badges | present/paid = emerald pair · late/pending = amber pair · absent/overdue = red pair (exact classes in the skill) |
| Theme parity | light and dark designed together; web toggle persists via next-themes |
| Elevation | light: subtle `shadow-card` + border; dark: borders only |

Never raw `bg-white` / `text-gray-900` / slate-only styles without a `dark:` counterpart.

## Web inventory (`web/src/components`)

| Group | Components |
|---|---|
| `ui/` (shadcn, radix-based) | button · card · input · label · select · table · dialog · alert-dialog · badge · sonner (toasts) · tabs · textarea · dropdown-menu · chart (Recharts) |
| `dashboard/` | `kpi-tile` (unit-tested) · `arc-meter` · `attendance-trend-chart` · `activity-feed` · `my-classes` · `dashboard-skeletons` |
| `reports/` (F18, AD-26) | `report-kpi` · `report-table` (tested; drill-through + visible-rows reporting) · `report-toolbar` (CSV/PDF export, PDF summary block) · `class-table` (tested) · `teacher-table` (tested) · `class-report` / `student-report` (tested) / `teacher-report` · `drilldown-header` |
| `settings/` (F19) | `about-` / `account-` / `appearance-` / `school-section` (first three tested) |
| `attendance/` | `teacher-attendance-panel` (AD-19 submission UI) |
| root | `theme-toggle` · `providers` |
| `auth/` | `login-showcase` — split-screen /login marketing panel (static product preview; no live-data claims) · `segmented-theme-toggle` (glass sliding thumb) · `password-strength-meter` |
| `schools/` | `school-card` (tested; Sample-marked preview variant) · `empty-state` (tested; hero + 3-step strip) · `create-school-dialog` |

## Mobile inventory (`mobile/src/components`)

| Component | Purpose |
|---|---|
| `ui.tsx` | small primitives (Screen with per-edge insets, Card, Button, Badge, Notice, Segment pill…) styled with NativeWind under the same token vocabulary |
| `arc-meter.tsx` | semicircular SVG gauge (dashboard hero — port of the web ArcMeter; react-native-svg) |
| `attendance-gauge-card.tsx` (tested) | dashboard attendance gauge + Students/Teachers pill toggle |
| `workspace-header.tsx` | School name + switcher + role chip above the tabs |

## Patterns both apps follow

- **Accessibility**: labeled inputs, `accessibilityLabel` on interactive RN elements (e.g. attendance chips announce student + status + action), focus states, semantic tables on web.
- **Errors and empty states**: every rejected operation surfaces a human message (`parseClassPulseError` + toast / Notice); empty states explain the next action — no silent failures (NFR-USA-02).
- **Loading**: skeletons (web dashboard), plain spinners/`ActivityIndicator` elsewhere — polish order follows the cut list.
- **Lists**: web tables for management data; RN `FlatList`/`ScrollView` for rosters; virtualized where rosters grow.
