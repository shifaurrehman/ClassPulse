# Feature: Teacher Assignments

| | |
|---|---|
| **Status** | ✅ As-built (F09, F10, FR-ASSIGN-01…03) |
| **Audience** | Developers, QA |
| **Depends on** | [GLOSSARY](../00-foundation/GLOSSARY.md) (Teacher assignment), [RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md) |
| **Feeds** | [ATTENDANCE.md](ATTENDANCE.md) |

## Behavior (as built)

| Operation | Actor | Path | Rules |
|---|---|---|---|
| Assign | Principal (web or mobile — AD-25) | `assign_teacher_to_class(p_class_id, p_teacher_membership_id)` | membership must be `teacher` role in the same School (`not_teacher` — principals/VPs cannot be assigned); duplicate active assignment rejected (`duplicate_assignment`); a previously-ended assignment **reactivates** in place (idempotent, BD-07) |
| End | Principal (web or mobile — AD-25) | `ended_at = now()` via column-grant-scoped update | trigger permits only null → value from clients; reactivation goes through the RPC |
| Teacher's class list (F10) | Teacher (M, W) | active assignments for their own Membership | exactly their classes — RLS scopes the rows, the membership filter narrows to the caller (FR-ASSIGN-03) |

Many-to-many by design: classes never rely on a single teacher column; multiple teachers may hold active assignments to one class.

## What the database guarantees

- `uq_teacher_assignments_active` — no duplicate active assignment per (class, membership).
- Composite FK to `school_memberships (id, school_id)` — an assignment cannot cross Schools; the role check lives in the RPC (not expressible as FK).

## Verified by

`ip2_rpc_tests.sh` (duplicate/reactivate/role errors) · `ip5_security_tests.sh` (teacher self-assignment denied) · `ip6_teacher_attendance.sh` (teacher roster derivation) · mobile unit tests (assignment filtering).
