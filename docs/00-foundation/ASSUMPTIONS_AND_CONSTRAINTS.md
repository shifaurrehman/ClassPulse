# Assumptions and Constraints

| | |
|---|---|
| **Status** | ✅ Written — Phase 1 |
| **Audience** | Implementing developer, reviewers |
| **Depends on** | [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md), [MVP_SCOPE.md](MVP_SCOPE.md), [GLOSSARY.md](GLOSSARY.md) |
| **Feeds** | Every later document — constraints bind all design decisions |

## Purpose

Record (1) the locked constraints the system must obey, (2) the assumptions the design leans on, and (3) the **adopted defaults** for points the locked decisions left underspecified. Nothing here may be silently changed later; changes require updating this register first.

## 1. Technology constraints (locked)

The stack is locked. Substitution requires an Architecture Decision Record in `01-architecture/ARCHITECTURE_DECISIONS.md` (planned).

| Area | Constraint |
|---|---|
| Auth | Supabase Auth, email + password, one global account per person |
| Tenancy | One shared PostgreSQL database; School = tenant; `school_id` on School-owned rows; role per Membership |
| Roles | `principal`, `teacher` only |
| Data access | Supabase JS + PostgreSQL RPC functions; Row Level Security on all exposed tenant tables |
| Web | Next.js, React, TypeScript, Tailwind CSS, shadcn/ui |
| Mobile | React Native, Expo, Expo Router, TypeScript, NativeWind |
| Shared | TanStack Query, Zustand, React Hook Form, Zod, shared TypeScript package |
| Server-side | Supabase Edge Functions only where Auth Admin / email delivery is required; **no custom backend server** |
| Deployment | Single Supabase project (one region), Vercel for web, EAS for mobile (→ `08-delivery/DEPLOYMENT_GUIDE.md`, planned) |

## 2. Delivery constraints

- **One experienced developer, ~48 hours total.** Every design choice in these documents is biased toward: platform-provided features over custom code, one Edge Function over several, defaults over configuration.
- **Documentation precedes implementation.** No migrations or code exist yet; documents must be self-sufficient to build from.
- **Greenfield repository.** Nothing to preserve, nothing to migrate.

## 3. Product assumptions

Assumed, not enforced. If reality diverges, the design still holds but performance targets ([PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md#3-non-functional-requirements)) may need revisiting.

| # | Assumption |
|---|---|
| PA-01 | A School has ≤ ~50 staff, ≤ ~40 classes, ≤ ~1,000 students. |
| PA-02 | Single campus per School (D09). |
| PA-03 | Teachers have a personal smartphone with connectivity when taking attendance. |
| PA-04 | One attendance session per class per day (not per period). |
| PA-05 | English-only UI (MVP). |
| PA-06 | Invitee emails are trusted to reach the right person; invitation acceptance is the security boundary, not email secrecy. |
| PA-07 | Small schools can tolerate Supabase built-in email sending limits (a few invitation emails per day). |

## 4. Adopted defaults register

Points the locked decisions left **underspecified**. Each was given an explicit default at documentation time rather than silently guessed; the user may override any entry — update this register and the documents listed under "impacts" together. Status **Adopted** means: design documents proceed on this default.

| ID | Underspecified point | Adopted default | Rationale | Impacts |
|---|---|---|---|---|
| AD-01 | "School's current local date" needs a timezone source, but no column was specified | `schools.timezone` (IANA name, e.g. `Asia/Karachi`), set by the creator at School creation, editable by Principal | AR-08 cannot be enforced without a server-side timezone; IANA names are unambiguous | `02-database/TABLES_AND_RELATIONSHIPS.md`, `05-features/SCHOOL_CREATION_AND_SWITCHING.md` |
| AD-02 | "Web is primarily for Principals" vs. "role-aware web navigation" — what do Teachers see on web? | Teachers can log in on web: School switcher + their class list + attendance history, **read-only**, no submission UI, no management screens | Avoids building/duplicating submission UI on web while honoring FR-NAV-01 | `04-frontend/WEB_APPLICATION.md`, `04-frontend/ROUTING_AND_NAVIGATION.md` |
| AD-03 | Academic years are "data foundation" but not an MVP feature — how does the first one exist? | `create_school` auto-creates exactly one current academic year; no academic-year UI in MVP. **Refined (Phase 3):** the year is the current **calendar year** in the School's timezone — label `'2026'`, Jan 1 – Dec 31; editing dates is post-MVP | Everything (classes, enrollments) hangs off an academic year; seeding it in the same transaction is cheapest; calendar-year spans avoid locale-specific term logic | `02-database/RPC_FUNCTIONS.md`, `05-features/SCHOOL_CREATION_AND_SWITCHING.md` |
| AD-04 | New-teacher invitations: pre-create the auth user, or send an invite link? | **Refined (Phase 3):** no account pre-creation. The email contains a single link `<APP_URL>/invite?token=…`; the invitee signs in or creates the account themselves with the invited email, then accepts. The inviter never sets or sees a password | One link instead of two; no dependency on hosted email templates/redirects; `email_mismatch` on accept still guarantees membership lands only on the invited address | `03-backend/EDGE_FUNCTIONS.md`, `03-backend/INVITATION_WORKFLOW.md` |
| AD-05 | Can a Principal invite another Principal in MVP? | No — invitations create Teacher Memberships only | Smallest permission surface; additional Principals are post-MVP | `02-database/RPC_FUNCTIONS.md`, `05-features/TEACHER_MANAGEMENT.md` |
| AD-06 | Invitation token rules unspecified | Opaque random token (URL-safe, ≥ 128 bits), single-use, 7-day expiry, only a hash stored at rest, reject on reuse/expiry/revocation | Tokens are bearer credentials; hashing + single-use bounds blast radius | `02-database/TABLES_AND_RELATIONSHIPS.md`, `03-backend/INVITATION_WORKFLOW.md` |
| AD-07 | Correction audit trail, but the canonical 11-table list should stay exhaustive | No new tables: corrections audited via `corrected_by` / `corrected_at` / `correction_note` columns on `attendance_records` (and session-level `last_corrected_at`) | Keeps the canonical schema exhaustive while still answering "who changed what" | `02-database/TABLES_AND_RELATIONSHIPS.md`, `05-features/ATTENDANCE.md` |
| AD-08 | Time window limiting Principal corrections? | No window — any submitted session correctable, always audited | Simplest honest rule for small schools; window is post-MVP refinement | `05-features/ATTENDANCE.md` |
| AD-09 | Email delivery channel for invitations | **Refined (Phase 3):** Supabase built-in SMTP handles auth emails (password reset); the custom invitation email is sent by the Edge Function via Resend (`RESEND_API_KEY`); custom SMTP remains a post-MVP swap | Auth emails work zero-config; custom email content requires a transactional sender, and Resend is Supabase's documented companion | `03-backend/EDGE_FUNCTIONS.md`, `08-delivery/ENVIRONMENT_VARIABLES.md` |
| AD-10 | Is password reset in MVP? | Yes — Supabase built-in reset flow, included as FR-AUTH-04 | Email/password auth without recovery is a support burden; cost is near zero | `05-features/AUTHENTICATION.md` |
| AD-11 | Email confirmation on signup? | Disabled for MVP signup; anyone can create an account, but an account alone grants access to nothing until invited / creating a school | Removes a dead-end from the invitation-first flow; security impact is minimal because accounts are inert | `05-features/AUTHENTICATION.md`, `03-backend/INVITATION_WORKFLOW.md` |
| AD-12 | Locked route lists contain no invitation-acceptance route, yet F08 requires acceptance | `/invite` exists on web and mobile (accept screen, token in query/deep link) | Derived necessity of locked feature F08, not new scope | `04-frontend/ROUTING_AND_NAVIGATION.md` |
| AD-13 | MIGRATION_STRATEGY puts profiles' RLS in `00002`, but the co-member `profiles_select` policy references `school_memberships` (created in `00004`) and `CREATE POLICY` resolves table references eagerly — the policy cannot be created before the referenced table exists | `00002` enables RLS on `profiles` and ships the self-contained `profiles_update_self` policy; the co-member `profiles_select` policy moves to `00004` (the file that creates `school_memberships`). Between the two, profiles is deny-by-default for SELECT — fail-closed, no exposure window | Keeps "RLS travels with its table" (RLS is enabled in `00002`) while remaining executable SQL; the alternative (creating `school_memberships` earlier) would reorder the locked migration sequence | `02-database/MIGRATION_STRATEGY.md`, `02-database/RLS_POLICIES.md` |
| AD-14 | MIGRATION_STRATEGY's note assumed SQL-language function bodies resolve table references lazily, letting `is_school_member`/`has_school_role` be created in `00003` before `school_memberships` exists; in practice `CREATE FUNCTION` validates the body at creation time, so this fails | The helper functions move to `00004` (after `school_memberships` is created in the same file, before any policy references them); `00003` remains as a reserved comment-only file so the migration numbering 00001–00009 stays intact | This is the fallback the MIGRATION_STRATEGY note itself prescribes ("put helpers in 00004 if in doubt"); policies and later migrations are unaffected | `02-database/MIGRATION_STRATEGY.md`, `02-database/DATABASE_DESIGN.md` |
| AD-15 | RPC_FUNCTIONS specifies `class_day_summary` as `language sql stable security invoker`, yet its contract requires raising `classpulse.forbidden` for non-members — a SQL-language body cannot raise exceptions | `class_day_summary` is implemented as `plpgsql stable security invoker set search_path = ''` with the identical signature, return shape and read semantics (reads through the caller's RLS) | The error contract and the language tag cannot both hold; the error contract is normative (clients depend on `classpulse.` codes), the language tag is an implementation detail with no observable difference otherwise | `02-database/RPC_FUNCTIONS.md` §7 |
| AD-16 | RPC_FUNCTIONS step 3 of `accept_school_invitation` says "If now() > expires_at: set status='expired' and fail" — but an RPC function is one transaction, and the raised error rolls back the very UPDATE that marked the row | The expiry check raises `classpulse.invitation_expired` on every presentation of an expired token; the row's persisted `status` stays `'pending'` with a past `expires_at`. Effective expiry is always computed from `expires_at` (list views already do this per INVITATION_WORKFLOW §3), so nothing downstream reads the stale status. A `pending` row with past `expires_at` is treated as expired everywhere | Security is unaffected (the token is unusable); persisting the transition would require a procedure with internal COMMIT, changing the client call contract from `rpc()` for zero MVP benefit | `02-database/RPC_FUNCTIONS.md` §3, `03-backend/INVITATION_WORKFLOW.md` §3 |
| AD-17 | The Edge Function must support browser `OPTIONS` preflights and `supabase-js` bearer-token calls, but the CORS origin policy is unspecified | Allow any CORS origin; the endpoint still requires a verified Supabase JWT and does not use browser cookies | CORS permits the web client to invoke the function across local, preview and production origins; it does not grant authorization or expose browser credentials | `03-backend/EDGE_FUNCTIONS.md`, `supabase/functions/send-school-invitation/index.ts` |
| AD-18 | The locked role enum has only `principal` \| `teacher`, but the product needs a staff role that operates under the Principal and takes Teacher attendance (user decision, post-MVP scope extension) | Add `vice_principal` to `school_memberships.role`. Semantics: school-scoped like every Membership; sees school data as a member; **may submit teacher attendance** (the Principal may too — the Principal retains supreme authority); may NOT manage students/classes/teachers or correct student attendance (those stay Principal-only, enforced by the existing RPC guards). `create_school_invitation` gains a `p_role` argument defaulting to `'teacher'`; `school_invitations` gains a `role` column (`'teacher'` \| `'vice_principal'`); `accept_school_invitation` creates the Membership with the invitation's role. Only Principals may invite either role (unchanged) | Extends the role enum without weakening a single existing guard: all read policies were already role-agnostic (`is_school_member`), and every write RPC already checks `has_school_role(..., 'principal')` or assignment, so vice_principal inherits zero write paths beyond the new RPC | `00-foundation/GLOSSARY.md` (roles, enums, RPC registry), `02-database/DATABASE_DESIGN.md`, `02-database/RPC_FUNCTIONS.md` |
| AD-19 | Teacher attendance needs submission semantics that the student model doesn't define (students are per-class, teachers are school-wide) | `teacher_attendance_sessions`: **one per School per school-local date** (AR-05 analogue), submitted by a vice_principal or principal; `teacher_attendance_records`: one per **teacher Membership** of the School — the roster is a snapshot of all `role='teacher'` memberships at submit time (a teacher invited and accepting later today is simply absent from today's snapshot; no retroactive gap). Statuses reuse `present` \| `late` \| `absent`. **No correction RPC in v1** — a wrong submission is immutable for the day; corrections are a documented cut, not a silent omission. Submission UI is web-only (Attendance → Teachers tab); mobile gets role-label support only | Mirrors the audited student-attendance integrity rules (atomic submit, duplicate rejection, roster validation) with the minimum new surface; deferring corrections keeps the RPC count at one addition instead of two | `02-database/RPC_FUNCTIONS.md` §8, `02-database/DATABASE_DESIGN.md`, `00-foundation/MVP_SCOPE.md` (F17) |
| AD-20 | The dashboard design mockup introduces Reports and Settings sections with no specified functionality (user decision, post-MVP UI scope) | Two web-only routes ship as **stubs**: `/s/{schoolId}/reports` (visible to principal and vice_principal in nav) and `/s/{schoolId}/settings` (visible to all roles; shows read-only School facts — name, timezone, role). Neither performs writes; real functionality is future scope requiring its own spec entries. Mobile gets neither route | Nav entries without destinations are dead ends — real routes with honest "coming" empty states keep navigation truthful while marking the surface as future scope | `00-foundation/GLOSSARY.md` §Routes, `web/src/app/s/[schoolId]/{reports,settings}/page.tsx` |
| AD-21 | Settings needs write semantics for profile and school data, but the locked RPC surface has no settings functions | All writes ride existing paths: display name via direct UPDATE under `profiles_update_self`; school name/timezone via direct UPDATE under `schools_update_principal` (the established client-write pattern, e.g. the students page). Changing the timezone redefines the school-local "today" for attendance (AR-08), so it requires an explicit confirmation dialog followed by `removeQueries(schoolTree)` + `invalidateQueries(schools)` + `setActive` refresh + `router.refresh()` so the server layout re-reads the school row. Password changes go through `supabase.auth.updateUser` with new+confirm validation (no current-password re-auth — the session is already authoritative). Documented cuts: no academic-year management, membership revocation, or school deletion — none have spec write paths | Keeps every existing guard intact (RLS policies were already denial-tested in ip5) while giving Settings real, auditable writes | `00-foundation/MVP_SCOPE.md` (F19), `web/src/app/s/[schoolId]/settings/page.tsx`, `web/src/components/settings/` |

| AD-22 | Test tooling was undecided: no unit/component/E2E framework existed anywhere; only shell integration suites against the local stack | Phased pyramid (T1 unit+E2E → T2 component+mobile → T3 CI): **Vitest** for `packages/shared` and `web` (ESM-native, no jest/babel layer); **jest-expo + Testing Library RN** for mobile; **Playwright** (already a declared web devDependency) for web E2E against the **local Supabase stack only** — never production, and Next 16's dev-server singleton means the suite reuses the developer's `next dev` on :3000 (journeys are read-only; `globalSetup` reseeds demo data). **MSW deliberately not used** — component tests mock at the module boundary instead; Supabase-coupled hooks stay covered by E2E + shell suites. Device-level mobile E2E (Maestro/Detox) is **deferred** (tracked in TEST_STRATEGY, not MVP_SCOPE — the MVP shipped). DB/RLS/RPC coverage remains the `scripts/ip*.sh` suites, consolidated under `npm run test:db` in T3 | One tool per layer, zero overlap with the locked stack, and every layer runs against realistic data without new infrastructure | `07-testing/TEST_STRATEGY.md`, `web/playwright.config.ts`, `packages/shared/vitest.config.ts`, `web/vitest.config.ts` |

## 5. Open questions and watch items

No question is currently blocking documentation. Watch items (revisit at implementation or post-MVP):

| ID | Item |
|---|---|
| OQ-01 | Supabase built-in email rate limits — fine for PA-07 volumes; if a School onboards 20 teachers in one afternoon, invitations may throttle. Watch at implementation; fallback is the AD-09 SMTP swap. |
| OQ-02 | Timezone data quality — Principals may pick the wrong timezone at creation; UI should default to the device timezone and show it prominently. |
| OQ-03 | Expo Go vs development build for NativeWind — confirm at implementation kickoff (`08-delivery/IMPLEMENTATION_PHASES.md`); a dev-client fallback changes setup time by ~1 hour, not the design. |

## 6. Documentation constraints

- Documents describe the **to-be-built** system; none may claim something is implemented until code exists and is verified.
- Canonical naming lives in [GLOSSARY.md](GLOSSARY.md); all documents use it verbatim.
- Underspecified decisions get an `AD-nn` entry here **before** other documents rely on them; genuinely undecided items are marked inline as ⚠️ **OQ-nn**.
