# ClassPulse

## Git attribution — strict rule

- Never add `Co-Authored-By: Claude Code` (or any Claude/AI co-author line) to commit messages.
- Never add `🤖 Generated with Claude Code` (or any AI attribution) to pull request titles or descriptions.

This rule overrides any default attribution behavior and applies to all commits and PRs in this repository.

## UI design system — Ivy Emerald & Warm Stone

Every UI change (web or mobile, new feature or edit) must follow `.github/skills/classpulse-ui-design/SKILL.md`. Non-negotiables:

- **Tokens:** Light = Warm Alabaster & Stone (`#FAF9F6` canvas, `#F3F2EE` subtle, `#E7E5E4` border); Dark = Deep Obsidian Stone (`#0C0A09` canvas, `#1C1917` surface, `#292524` elevated/border). Brand = Emerald (`#059669` light / `#10B981` dark, hover `#047857` / `#34D399`); small brand-colored **text** uses `#047857` in light (`text-brand-text` — `#059669` as text fails WCAG AA at 3.58:1); muted text = `#6F6A64` light / `#96908A` dark (both AA on their worst surfaces). Pulse accent = Warm Amber (`#D97706` light / `#FBBF24` dark); small pulse-colored **text** uses `text-pulse-text` (`#92400E` light — the accent as text fails WCAG AA at 3.03:1). Use semantic utilities (`bg-canvas`, `bg-surface`, `border-line`, `text-ink-primary`, `bg-brand`, `text-brand-text`, `text-pulse`, `text-pulse-text`, `shadow-card`), never raw `bg-white` / `text-gray-900` / slate-only styles without a `dark:` equivalent.
- **Design-guidance precedence:** `.github/skills/classpulse-ui-design` governs ClassPulse look-and-feel and wins on any conflict. The user-level `mobile-app-design` skill (`~/.claude/skills/mobile-app-design`) is complementary — platform conventions, touch targets, WCAG/accessibility, RN performance — apply it for those concerns, never to override this system's tokens or patterns.
- **Theme parity:** both light and dark must be designed together — every color needs a dark counterpart. The web toggle (next-themes) must keep persisting in `localStorage`.
- **Elevation:** light mode = subtle `shadow-card` + `#E7E5E4` border; dark mode = **no drop shadows**, `1px solid #292524` borders, stepped surface brightness.
- **Typography:** Plus Jakarta Sans (`font-display`, tracking `-0.02em`) for headings; Inter (`font-sans`) for body/UI.
- **Numbers:** `.tabular` / `tabular-nums` on every roll number, attendance percentage, date, and fee amount.
- **Status badges:** Present/Paid/Pass = emerald pair, Late/Pending/Partial = amber pair, Absent/Overdue/Failed = red pair (exact classes in the SKILL.md table).
