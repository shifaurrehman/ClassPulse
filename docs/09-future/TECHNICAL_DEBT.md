# Technical Debt

| | |
|---|---|
| **Status** | ✅ As-built register (living document) |
| **Audience** | Developers |
| **Depends on** | [POST_MVP_ROADMAP.md](POST_MVP_ROADMAP.md) (some debts are lifted by roadmap items) |
| **Feeds** | — |

Known, accepted debts with their trigger condition for removal. None block the pilot; all have workarounds in place.

| ID | Debt | Impact / trigger to fix |
|---|---|---|
| TD-01 | **postgrest v17.1 image retag workaround** — supabase CLI 3.6.0 pins `postgrest:v17.1`, which the registry no longer serves; CI's composite action and local setup `docker pull` the `v17.1-middleware` tag and re-tag it. | Remove when the CLI bumps its pin. Until then every fresh runner/machine needs the retag (encoded in `.github/actions/setup-local-stack`). |
| TD-02 | **E2E reuses a running dev server locally** — Playwright's `webServer.reuseExistingServer` attaches to whatever is on :3000; a stale server can test old code. CI is unaffected (it starts its own). | If local flakes appear, kill the dev server before `npm run test:e2e --workspace web`, or flip `reuseExistingServer` off locally. |
| TD-03 | **Drill-down URLs are write-only after mount** — reports (`?tab/?class/…`, AD-26) and attendance (`?date/?session`) seed state once; browser Back changes the URL but not the view. | Fix by deriving view state from `useSearchParams()` reactively. Low priority: in-app back chips exist everywhere the pattern is used. |
| TD-04 | **Expected-sessions proxy** (AD-26) — "expected = distinct school-wide session dates × active assigned classes" overcounts for assignments that start mid-range. | Replaced by timetables (D06) or a school-calendar source; the UI labels it as a proxy meanwhile. |
| TD-05 | **Mobile styling is slate-palette + explicit `dark:` pairs**, not the web's semantic token layer (`bg-canvas`, `border-line`, …). The Screen background was aligned to `#0C0A09` (PR #20) but screens otherwise use `slate-*` raws. | **Resolved 2026-12-31** — all 247 raw neutral refs across the 21 styled files migrated to the semantic layer (`text-ink-*`/`dark:text-dark-ink-*`, `border-hairline`/`dark:border-dark-border`, `bg-surface`/`bg-subtle`/`dark:bg-dark-*`); the `slate`/`gray` remap in `mobile/tailwind.config.js` remains only as a safety net. Done before the design system grew new surfaces, as prescribed. |
| TD-06 | **Dark-mode muted-text contrast** — `text-ink-muted` (#78716C on #1C1917) borders WCAG AA for small text; surfaced in the AD-26 visual review across report cards. | **Resolved.** Muted tokens fixed in 2d1299b (#6F6A64 light / #96908A dark); the prescribed full pair audit (2026-12-31, PR #106) confirmed muted, secondary and every status-pill pair clears AA on worst-case surfaces in both themes, and closed the one remaining gap — pulse accent as small light text — with the `--brand-pulse-text` token. Locked by `web/src/app/globals-contrast.test.ts`. |
| TD-07 | **Actions Node 20 deprecation annotations** — `actions/checkout@v4` / `setup-node@v4` are force-run on Node 24; runs are green but annotated. | Bump to the next action majors when released. |
| TD-08 | **watchman recrawl warnings** during mobile jest runs on this machine (watch dropped/recrawled repeatedly). | Cosmetic; `watchman watch-del` + `watch-project` silences it. |
| TD-09 | **No scheduler** (BD-06) — billing rollover is lazy (on read), reminders are in-app banners only; email reminders need cron (see roadmap). | Lifted by the scheduled-reminders roadmap item. |
| TD-10 | **Seed writes attendance as service role** — `scripts/seed_demo.sh` inserts sessions/records directly because `submit_attendance` rejects non-teachers; test-only path. | None — documented so nobody "fixes" it into a security hole. |
| TD-11 | **D11 row drifted** — MVP_SCOPE's deferred-analytics text said "no trends, exports or dashboards" after F13/F14/F18 shipped them. | Fixed in the DOCUMENTATION_AUDIT pass (row now defers only *advanced* analytics). |

## Register discipline

Add a TD-nn entry here when knowingly shipping with a workaround — same habit as AD-nn for product decisions. Cite the TD from the PR description so the debt stays findable.
