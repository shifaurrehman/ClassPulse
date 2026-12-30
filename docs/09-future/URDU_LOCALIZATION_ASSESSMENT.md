# Urdu Localization Assessment

| | |
|---|---|
| **Status** | 📋 Estimate ready — decision pending pilot evidence (issue #57) |
| **Audience** | Operator (go/no-go decider), implementing developer |
| **Basis** | Codebase string audit (2026-12-30), stack survey, solo-operator constraints |
| **Feeds** | [ASSUMPTIONS_AND_CONSTRAINTS.md PA-05](../00-foundation/ASSUMPTIONS_AND_CONSTRAINTS.md) · a new implementation ticket **if go** |

## Purpose

PA-05 scoped the MVP to an English-only UI. Competitors advertise Urdu (PakSchooling ships an Urdu locale; KiddieCove advertises 24/7 Urdu & English support). This document supplies the missing half of the decision: **what Urdu would actually cost** — so the pilot-cohort answers (issue #57 step 1) land on numbers, not vibes. It deliberately does **not** record a go/no-go; that is recorded in PA-05 once the pilot answers exist.

## What would be localized — the audited surface

Grep-audited 2026-12-30 (heuristic counts, ±20%; enough for estimating, not for extracting):

| Surface | Size | Notes |
|---|---|---|
| Web UI copy | ~263 JSX text runs + ~400 copy literals across 39 files | Landing, auth, legal, settings, students/classes/attendance/reports screens |
| Mobile UI copy | ~370 strings (labels, titles, notices, buttons) | Login/schools/invite + workspace tabs + import/reports/settings |
| Shared-package copy | Error-code → message map, Zod validation defaults, `roleLabel`, support constants | Zod defaults are English and mostly lack explicit messages — they need message catalogs, not edits |
| Locale-pinned formatters | 11 sites (`"en-US"` / `"en-CA"`) | Dates in reports, member-since, CSV headers; would need `ur-PK` variants (Urdu month names, Eastern Arabic numerals optional) |
| Transactional email | Invitation template (Edge Function) | Full HTML email; a translated variant or bilingual single template |
| Fonts | Plus Jakarta Sans, Inter, Geist Mono | **None cover the Arabic script.** Urdu needs Noto Nastaliq Urdu (display; tall line-height — paddings/metrics must be re-tuned) or Noto Naskh Arabic (compact, safer default) — on web *and* mobile |
| Directionality | Urdu is **RTL** | ~77 directional utilities on web (`pl-*`, `left-*`…), 8 on mobile; the design system (SKILL.md) has no RTL rules yet |

**Total translatable: roughly 700–900 strings / 8–10k words** including validation and error copy.

## The two hard parts (beyond string extraction)

1. **RTL is a layout migration, not a flag.** Tailwind needs logical properties (`ps-/pe-/start-/end-`) or `rtl:` variants across the audited 77 sites; icons and directional affordances (arrows, carousels, the attendance segmented control) need review. Native RTL (`I18nManager`) on mobile flips the whole tree — every screen needs an RTL visual pass in both themes. The design system needs an RTL section before any of this starts, or light and dark parity (its core rule) silently breaks.
2. **Shared-package strings have no locale path.** `@classpulse/shared` is pure by design; its user-facing copy (error map, Zod messages) needs a locale-parameterized messages module (`messages("ur")`) consumed by both apps — an API change rippling through every error surface.

## Framework path (if go)

| App | Choice | Why |
|---|---|---|
| Web | **next-intl** (App Router) | Locale via cookie (no `/ur` URL churn for an app-like product); server + client messages; ICU plurals for the count-heavy billing copy |
| Mobile | **expo-localization + i18n-js** (or react-i18next) | Expo-blessed; device-locale detection; `I18nManager` for RTL |
| Shared | locale-parameterized message catalogs | Keeps the package pure; one source for both apps |
| Fonts | Noto Naskh Arabic (body/UI) + Noto Nastaliq Urdu (optional display accents) | Naskh's metrics are closest to the current type scale; Nastaliq re-tunes every paddings/metrics decision |

## Effort estimate (solo operator, implementation days)

| Phase | Scope | Days |
|---|---|---|
| 0 — Infrastructure | next-intl + expo-localization wiring, catalogs scaffold, Urdu fonts, RTL spike + design-system RTL rules, shared messages API | **3–5** |
| 1 — Attendance-first (the issue's own priority) | Login, schools list, attendance submission + day view, the invitation email — the daily surfaces only (~⅓ of strings) | **2–3** |
| 2 — Full surface | Remaining screens, billing/settings, validation + error copy, CSV headers | **3–4** |

**Translation:** 8–10k words Urdu. Human agency ≈ $200–500; machine-assisted with human review ≈ $50–150. Budget one review pass by a native-speaker teacher from a pilot school (free, and better than an agency for school vocabulary).

**Ongoing tax:** every new UI string ships in two catalogs (~15–20% overhead on UI work); marketing and **legal pages stay English** — the #72 rule applies doubly to translated legal claims.

## Recommendation shape (for the decision, not the decision)

Staged go **if** the pilot evidence supports it:

- **≥1 pilot school says Urdu changes staff adoption** → do Phase 0 + 1 only (~5–8 days + translation), measure submission completion and support questions from that school's staff, then decide Phase 2 on that evidence.
- **Pilot schools indifferent** → no-go; record the answers against this estimate in PA-05 and revisit only if a competitor's Urdu becomes a visible loss in the field.

The question script for the cohort is in issue #57 (ask about the attendance screen first — it's the daily surface and the only one teachers can't avoid).

## Decision record

| Date | Evidence | Decision |
|---|---|---|
| 2026-12-30 | Effort estimate complete (this document) | **Pending** — awaiting pilot-cohort answers (issue #57 acceptance) |
