# API Contracts

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer (web + mobile + shared package) |
| **Depends on** | [BACKEND_DESIGN.md](BACKEND_DESIGN.md), [../02-database/RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md), [../02-database/RLS_POLICIES.md](../02-database/RLS_POLICIES.md) |
| **Feeds** | `04-frontend/STATE_MANAGEMENT.md` (planned), `05-features/*` (planned), `07-testing/INTEGRATION_TESTS.md` (planned) |

## Purpose

The complete client↔backend call surface: every auth operation, table read/write and RPC invocation the two apps make, with payloads, filters and error handling. All calls go through `supabase-js`; all authorization is server-side. Zod schemas mirroring these shapes live in `@classpulse/shared` (→ `04-frontend/SHARED_PACKAGE.md`, planned).

## 1. Authentication (Supabase Auth SDK)

| Operation | Call | Notes |
|---|---|---|
| Sign up | `supabase.auth.signUp({ email, password, options: { data: { display_name } } })` | Email confirmation disabled (AD-11); trigger creates `profiles` row |
| Sign in | `supabase.auth.signInWithPassword({ email, password })` | generic errors (FR-AUTH-05) |
| Sign out | `supabase.auth.signOut()` | clears session; client also clears Zustand school context |
| Reset password | `supabase.auth.resetPasswordForEmail(email, { redirectTo: '<app>/login?update=1' })` | AD-10; the origin/scheme must be in the Auth redirect allow-list (`supabase/config.jsonc` locally — #80) |
| Session | `supabase.auth.getSession()` / `onAuthStateChange` | restore on launch |

## 2. Table reads (PostgREST selects under RLS)

| Data | Call (shape) | Used by |
|---|---|---|
| My Schools | `.from('school_memberships').select('id, role, schools(id, name, timezone)')` | `/schools` switcher (F03/F04) |
| Members list | `.from('school_memberships').select('id, role, profiles(display_name, email)')` — filtered by selected school | teachers screen (F-TEACHER-04) |
| Pending invitations | `.from('school_invitations').select('id, email, status, expires_at, email_sent_at').eq('school_id', sid)` | teachers screen |
| Academic years | `.from('academic_years').select('*').eq('school_id', sid)` | context (mostly implicit) |
| Classes | `.from('classes').select('id, name, archived_at').eq('school_id', sid).order('name')` (+ `.is('archived_at', null)` for active) | class lists (F06/F10) |
| My classes (teacher) | `.from('teacher_assignments').select('id, class:classes(id, name)').eq('school_id', sid).is('ended_at', null)` + membership filter | F10 — note RLS already scopes rows; the filters are cosmetic |
| Students | `.from('students').select('*').eq('school_id', sid).order('full_name')` | F07 |
| Roster | `.from('class_students').select('id, status, student:students(id, full_name)').eq('class_id', cid).eq('status','active')` | F11, attendance screen |
| Session history | `.from('attendance_sessions').select('*, class:classes(name)').eq('school_id', sid).gte('session_date', from).lte('session_date', to).order('session_date desc')` | F14 |
| Records of a session | `.from('attendance_records').select('*, student:students(full_name)').eq('session_id', sess)` | F14, correction UI |
| Student history | `.from('attendance_records').select('*, session:attendance_sessions(session_date, class:classes(name))').eq('student_id', st)` | F14 |

## 3. Table writes (management CRUD, principal-gated by RLS)

| Operation | Call | Notes |
|---|---|---|
| Create class | `.from('classes').insert({ school_id, academic_year_id, name })` | unique year+name error → friendly message |
| Rename / archive class | `.from('classes').update({ name } | { archived_at: new Date().toISOString() }).eq('id', id)` | |
| Create / edit student | `.from('students').insert({ school_id, full_name })` / `.update({ full_name })` | |
| Deactivate student | End active `class_students` enrollments (`status: 'inactive', ended_at: now`), then set `students.inactive_at` | Two writes; known non-atomic MVP trade-off. Attendance history is preserved. |
| Enroll student | `.from('class_students').insert({ school_id, class_id, student_id, academic_year_id })` | partial-unique violation ⇒ already actively enrolled |
| End enrollment / transfer | `.update({ status:'inactive', ended_at: now }).eq('id', id)` then new insert | two calls — known non-atomic trade-off ([DATABASE_DESIGN.md](../02-database/DATABASE_DESIGN.md#3-write-access-matrix)) |
| Unassign teacher | `.from('teacher_assignments').update({ ended_at: now }).eq('id', id)` | column-grant scoped |
| Revoke invitation | `.from('school_invitations').update({ status:'revoked' }).eq('id', id)` | column-grant + trigger guarded |
| Update school | `.from('schools').update({ name } | { timezone })` | principal |

## 4. RPC calls (canonical 7)

All: `await supabase.rpc('<name>', { … })`; product failures return PostgREST error with `classpulse.<code>` message (see [error table](../02-database/RPC_FUNCTIONS.md#error-convention)) — the shared package exports a `parseClassPulseError()` that maps codes to human messages.

| RPC | Payload | Returns | Called from |
|---|---|---|---|
| `create_school` | `{ p_name, p_timezone }` | `schools` row | `/schools` (create form) |
| `create_school_invitation` | `{ p_school_id, p_email }` | `{ invitation_id, token, expires_at }` | teachers screen → then immediately invoke Edge Function |
| `accept_school_invitation` | `{ p_token }` | `{ school_id, school_name, role }` | `/invite` |
| `assign_teacher_to_class` | `{ p_class_id, p_teacher_membership_id }` | `teacher_assignments` row | teachers screen |
| `submit_attendance` | `{ p_class_id, p_session_date, p_records }` where `p_records = [{ student_id, status }]` (full roster, defaults resolved client-side) | `{ session_id, present, absent, late }` | mobile attendance screen |
| `correct_attendance` | `{ p_session_id, p_records: [{ record_id, status }], p_note }` | updated `attendance_records` rows | web attendance screen |
| `class_day_summary` | `{ p_school_id, p_date }` | summary rows (see [contract](../02-database/RPC_FUNCTIONS.md#7-class_day_summary-read-model)) | overview screens |

### Example — submit attendance

```json
// supabase.rpc('submit_attendance', {
//   p_class_id: "0c9…", p_session_date: "2026-12-10",
//   p_records: [
//     { "student_id": "a1…", "status": "present" },
//     { "student_id": "b2…", "status": "absent" },
//     { "student_id": "c3…", "status": "late" }
//   ] })
// 200 → { "session_id": "ee1…", "present": 27, "absent": 1, "late": 1 }
// 400 → message "classpulse.roster_mismatch: submitted students do not match the active roster"
```

## 5. Edge Function call

| Operation | Call |
|---|---|
| Send invitation email | `supabase.functions.invoke('send-school-invitation', { body: { invitationId, token } })` — JWT attached automatically |

Contract, auth verification and failure semantics: [EDGE_FUNCTIONS.md](EDGE_FUNCTIONS.md).

## 6. Cache/invalidation triggers

Every write above maps to TanStack Query invalidations with `schoolId` in the key — specified in `04-frontend/STATE_MANAGEMENT.md` (planned). Rule of thumb: after any write, invalidate `['school', schoolId, <entity>]` and any `class_day_summary` queries for affected dates.
