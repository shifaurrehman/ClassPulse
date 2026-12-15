# Feature: Class Management

| | |
|---|---|
| **Status** | ✅ As-built (F06, FR-CLASS-01…03) — web + mobile surface (AD-25) |
| **Audience** | Developers, QA |
| **Depends on** | [GLOSSARY](../00-foundation/GLOSSARY.md) (Classes), [DATABASE_CONSTRAINTS.md](../02-database/DATABASE_CONSTRAINTS.md) |
| **Feeds** | [STUDENT_MANAGEMENT.md](STUDENT_MANAGEMENT.md), [ATTENDANCE.md](ATTENDANCE.md) |

## Behavior (as built) — web `/s/{schoolId}/classes` + mobile Classes tab (AD-25)

| Operation | Path | Rules |
|---|---|---|
| Create | PostgREST insert under `classes_insert_principal` | belongs to the School's **current** academic year; name unique within the year (`uq_classes_year_name` → friendly "already exists" message); 1–80 chars |
| Rename | update under `classes_update_principal` | same uniqueness rule applies |
| Archive | `archived_at = now()` | soft only — **no delete anywhere** (DD-05); archived classes drop out of attendance/summaries but keep full history (FR-CLASS-03) |

Teachers see exactly their assigned classes on both platforms (F10 — mobile links straight into attendance); principals can create, rename and archive from either surface (AD-25); VPs see the class list read-only.

## What the database guarantees

- `uq_classes_id_school` + composite FKs on children: a class or its enrollments can never attach to another School (DD-04).
- Archived classes: `assign_teacher_to_class` and `submit_attendance` reject with `class_archived`; all reads continue.
- `class_day_summary` and mobile history list active classes only.

## Verified by

`ip2_rpc_tests.sh` (archived-class rejections) · `ip5_security_tests.sh` (teacher rename/archive denied; cross-tenant class write denied) · web E2E does not mutate classes (read-only journeys — creation flows covered by unit tests + manual checklist) · mobile uses the same write paths (AD-25; Dialog/ConfirmDialog forms mirror the web patterns).
