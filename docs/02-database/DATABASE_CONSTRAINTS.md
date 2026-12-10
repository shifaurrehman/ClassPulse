# Database Constraints

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer, reviewers |
| **Depends on** | [TABLES_AND_RELATIONSHIPS.md](TABLES_AND_RELATIONSHIPS.md), [MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md#attendance-rules) |
| **Feeds** | [MIGRATION_STRATEGY.md](MIGRATION_STRATEGY.md), `07-testing/DATABASE_TESTS.md` (planned) |

## Purpose

Exhaustive register of unique constraints, partial unique indexes, check constraints and query indexes, each mapped to the requirement it enforces. **Every business rule that can be a database constraint must be one** — app code and RPCs re-validate, but the constraint is the guarantee. Names use the listed conventions so tests can target them.

Naming: `uq_<table>_<cols>` unique · `pk_<table>` primary · `cq_<table>_<rule>` check · `ix_<table>_<cols>` index · `ck` guard triggers `tg_<table>_<purpose>`.

## Unique constraints and partial unique indexes

| Name | Table | Definition | Enforces |
|---|---|---|---|
| pk_* (×11) | all | `primary key (id)` | DD-01 |
| uq_profiles_email | profiles | `unique (email)` | one profile per Account email |
| uq_school_memberships_school_profile | school_memberships | `unique (school_id, profile_id)` | R-02, one Membership per (School, profile) |
| uq_school_memberships_id_school | school_memberships | `unique (id, school_id)` | composite FK target (DD-04) |
| uq_school_invitations_token_hash | school_invitations | `unique (token_hash)` | tokens unforgeable/un-reusable (AD-06) |
| uq_school_invitations_pending_email | school_invitations | `unique (school_id, email) where status = 'pending'` | R-08, one pending invitation per email |
| uq_academic_years_school_label | academic_years | `unique (school_id, label)` | no duplicate year labels |
| uq_academic_years_school_current | academic_years | `unique (school_id) where is_current` | R-03, exactly one current year |
| uq_academic_years_id_school | academic_years | `unique (id, school_id)` | composite FK target |
| uq_classes_year_name | classes | `unique (academic_year_id, name)` | FR-CLASS-01 |
| uq_classes_id_school | classes | `unique (id, school_id)` | composite FK target |
| uq_students_id_school | students | `unique (id, school_id)` | composite FK target |
| uq_class_students_active_year | class_students | `unique (student_id, academic_year_id) where status = 'active'` | R-04 = FR-STUDENT-03 |
| uq_teacher_assignments_active | teacher_assignments | `unique (class_id, membership_id) where ended_at is null` | R-05, no duplicate active assignment |
| uq_attendance_sessions_class_date | attendance_sessions | `unique (class_id, session_date)` | **AR-01** — one session per Class per date |
| uq_attendance_sessions_id_school | attendance_sessions | `unique (id, school_id)` | composite FK target |
| uq_attendance_records_session_student | attendance_records | `unique (session_id, student_id)` | **R-07** — one record per Student per session |

## Check constraints

| Name | Table | Definition | Enforces |
|---|---|---|---|
| cq_school_memberships_role | school_memberships | `role in ('principal','teacher')` | locked role set |
| cq_school_invitations_status | school_invitations | `status in ('pending','accepted','expired','revoked')` | invitation lifecycle |
| cq_academic_years_dates | academic_years | `ends_on > starts_on` | sane period |
| cq_classes_name_len | classes | `length(trim(name)) between 1 and 80` | nonblank name |
| cq_students_name_len | students | `length(trim(full_name)) between 1 and 120` | nonblank name |
| cq_class_students_status | class_students | `status in ('active','inactive')` | enrollment lifecycle |
| cq_attendance_records_status | attendance_records | `status in ('present','absent','late')` | **FR-ATT-07 / AR statuses** |
| cq_attendance_records_note_len | attendance_records | `correction_note is null or length(correction_note) <= 500` | bounded notes |
| cq_schools_name_len / cq_profiles_* | schools / profiles | length bounds | nonblank inputs |

## Guard triggers (business transitions)

| Name | Table | Behavior | Enforces |
|---|---|---|---|
| tg_school_invitations_status_transition | school_invitations | allow `pending → revoked`, `pending → accepted`, `pending → expired` (server-side only); reject all other transitions from client role | FR-TEACHER-05 without opening arbitrary writes |
| tg_teacher_assignments_ended_at | teacher_assignments | client may only set `ended_at` from null → value (end an assignment); reactivation goes through `assign_teacher_to_class` | FR-ASSIGN-02 surface |
| tg_<table>_updated_at (×11) | all | maintain `updated_at` | standard |

## Query indexes (performance, PA-01 scale)

| Name | Table | Definition | Serves |
|---|---|---|---|
| ix_school_memberships_profile | school_memberships | `(profile_id)` | school switcher: my memberships |
| ix_school_invitations_school_pending | school_invitations | `(school_id) where status = 'pending'` | principal invitation list |
| ix_classes_school_year | classes | `(school_id, academic_year_id)` | class list |
| ix_students_school | students | `(school_id)` where `inactive_at is null` | student management |
| ix_class_students_class_active | class_students | `(class_id)` where `status = 'active'` | roster + AR-02 roster check |
| ix_class_students_student | class_students | `(student_id)` | student history |
| ix_teacher_assignments_membership_active | teacher_assignments | `(membership_id)` where `ended_at is null` | teacher class list (F10) |
| ix_teacher_assignments_class_active | teacher_assignments | `(class_id)` where `ended_at is null` | assignment check in `submit_attendance` |
| ix_attendance_sessions_school_date | attendance_sessions | `(school_id, session_date)` | day overview (F13) + history (F14) |
| ix_attendance_records_session | attendance_records | `(session_id)` | session detail |
| ix_attendance_records_student | attendance_records | `(student_id)` | per-student history (F14) |

## Rules enforced *outside* constraints (and why)

| Rule | Where enforced instead |
|---|---|
| AR-02 roster coverage (all active enrollments present) | `submit_attendance` — requires comparing a submitted set against a live query; not expressible as a constraint |
| AR-05 no teacher overwrite | absent UPDATE path + `submit_attendance` conflict check |
| AR-06 correction audit | `correct_attendance` stamps columns |
| AR-07 assigned-class-only submission | `submit_attendance` membership+assignment check |
| AR-08 school-local-date | `submit_attendance` date comparison vs `schools.timezone` |
| Teacher-membership role of `membership_id` | `assign_teacher_to_class` check (role is not part of any key) |
| Timezone validity | `create_school` validates against `pg_timezone_names` (not immutable → cannot be a CHECK) |

Concurrency note (NFR-INT-01): two teachers submitting the same Class/date hit `uq_attendance_sessions_class_date`; `submit_attendance` uses `insert … on conflict do nothing` and, when zero rows return, raises `classpulse.already_submitted` — exactly one transaction wins, the loser gets a clean error, no partial writes (the whole function is one transaction).
