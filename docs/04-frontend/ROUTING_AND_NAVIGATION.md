# Routing and Navigation

| | |
|---|---|
| **Status** | ✅ Written — Phase 2 (as-built) |
| **Audience** | Frontend developers |
| **Depends on** | [GLOSSARY.md](../00-foundation/GLOSSARY.md#routes) (canonical) |
| **Feeds** | [WEB_APPLICATION.md](WEB_APPLICATION.md), [MOBILE_APPLICATION.md](MOBILE_APPLICATION.md) |

## Purpose

The canonical route lists (owned by the [GLOSSARY](../00-foundation/GLOSSARY.md#routes)) and the as-built navigation/guard behavior on top of them. Routes are **locked**: a new route requires a registry change first.

## Routes (as-built = canonical)

| App | Routes |
|---|---|
| Web | `/login` · `/schools` · `/invite` · `/s/{schoolId}/dashboard` · `/s/{schoolId}/classes` · `/s/{schoolId}/students` · `/s/{schoolId}/teachers` · `/s/{schoolId}/attendance` · `/s/{schoolId}/reports` (AD-20) · `/s/{schoolId}/settings` (AD-20) |
| Mobile | `/login` · `/schools` · `/invite` · `/s/{schoolId}/dashboard` · `/s/{schoolId}/classes` · `/s/{schoolId}/attendance` (tabs) · `/s/{schoolId}/students` (AD-25) · `/s/{schoolId}/teachers` (AD-25) · `/s/{schoolId}/reports` (AD-25) · `/s/{schoolId}/report-{class,student,teacher}` (AD-26 drill-downs) · `/s/{schoolId}/settings` (AD-25) |

Route builders live once in `@classpulse/shared` (`webRoutes` / `mobileRoutes`) — screens never string-build paths.

## Guards (defense in depth)

| Guard | Web | Mobile |
|---|---|---|
| Unauthenticated | middleware: 307 → `/login?next=…` (public: `/login`, `/invite`, `/`) | auth-context gate in the tabs layout → `/login` |
| Non-member of the URL's School | server school layout → redirect `/schools` | layout Membership check → `/schools` |
| Wrong role for a screen | nav hides it **and** data reads return nothing (RLS) — the screen cannot leak | same — nav by role, RLS as the floor |
| Session expiry | supabase-js refresh; middleware re-checks per request | supabase-js refresh in auth context |

**The URL is not authorization** (F05): every request re-derives Membership server-side (web) or via RLS-scoped reads (mobile).

## Navigation by role (F16 / FR-NAV-01)

**Web** — `navFor(schoolId, role)` (`web/src/app/s/[schoolId]/nav.ts`, pure + unit-tested):

| Nav item | Teacher | Vice Principal | Principal |
|---|---|---|---|
| Dashboard / Classes / Attendance / Settings | ✅ | ✅ | ✅ |
| Students / Teachers / Reports | ❌ | ✅ | ✅ |

Teachers' Attendance page defaults to the **Take attendance** tab — teachers submit student attendance on web too (AD-25 supersedes AD-02's read-only web view). The whole-school Day view stays visible to them, read-only; the Teachers tab (AD-19 submission) renders for principal/VP only.

**Mobile** — a Stack layout (Membership guard + workspace context + the AD-24 billing banner) wraps the `(tabs)` group and the AD-25 management stack routes. The tabs render **Dashboard · Classes · Attendance · Settings** for every role; **content** differs (teacher sees only assigned classes + the submission flow; principals/VPs get the day overview, the Attendance Students/Teachers toggle, and a role-aware **Management card** on the Dashboard linking to Students, Teachers and Reports). VPs see the management screens read-only — principal-only write actions are hidden on both platforms (AD-18/AD-25); the server remains the floor. Mobile follows the system theme (no appearance toggle — AD-25 cut).

## Deep links

- **Invitation acceptance** (`/invite?token=…`): the email's single CTA. On web the token rides the query string; on mobile it opens the app's `/invite` route. Acceptance requires a session — unauthenticated users are routed through `/login?next=/invite?token=…` (AD-04).
- **Password reset** returns to `/login?reset=1` (web) — redirects are allow-listed in Supabase Auth config.

## School switching (F04 / FR-SCHOOL-06)

Both apps: switcher lists exactly the caller's Memberships (server-resolved); selecting another School clears the **entire** `['school']` query subtree before navigating, so no prior School's data can render. The Zustand workspace is re-set from the freshly server-resolved shell/layout values.
