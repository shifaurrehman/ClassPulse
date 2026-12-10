# Entity Relationship Diagram

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer, reviewers |
| **Depends on** | [DATABASE_DESIGN.md](DATABASE_DESIGN.md), [GLOSSARY.md](../00-foundation/GLOSSARY.md) |
| **Feeds** | [TABLES_AND_RELATIONSHIPS.md](TABLES_AND_RELATIONSHIPS.md), `06-security/TENANT_ISOLATION.md` (planned) |

## Purpose

One diagram of the whole MVP data model, with the relationship rules the Mermaid drawing cannot fully express (composite FKs, partial unique indexes). Column-level detail lives in [TABLES_AND_RELATIONSHIPS.md](TABLES_AND_RELATIONSHIPS.md) — entities here show only identifying/key columns. Audit FKs (`created_by`, `submitted_by`, `corrected_by`, … → `profiles`) are omitted from the diagram for readability; they exist and are specified in the table document.

## ERD

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "trigger creates"
    PROFILES ||--{ SCHOOL_MEMBERSHIPS : "holds role per school"
    SCHOOLS ||--{ SCHOOL_MEMBERSHIPS : "tenant of membership"
    SCHOOLS ||--{ SCHOOL_INVITATIONS : "receives"
    SCHOOLS ||--{ ACADEMIC_YEARS : "frames"
    SCHOOLS ||--{ CLASSES : "owns"
    ACADEMIC_YEARS ||--{ CLASSES : "groups"
    SCHOOLS ||--{ STUDENTS : "owns"
    CLASSES ||--{ CLASS_STUDENTS : "enrolls via"
    STUDENTS ||--{ CLASS_STUDENTS : "enrolled via"
    ACADEMIC_YEARS ||--{ CLASS_STUDENTS : "scoped to"
    SCHOOL_MEMBERSHIPS ||--{ TEACHER_ASSIGNMENTS : "assigned via"
    CLASSES ||--{ TEACHER_ASSIGNMENTS : "receives"
    CLASSES ||--{ ATTENDANCE_SESSIONS : "one per date"
    ATTENDANCE_SESSIONS ||--{ ATTENDANCE_RECORDS : "contains"
    STUDENTS ||--{ ATTENDANCE_RECORDS : "has status in"

    AUTH_USERS {
        uuid id PK
    }
    PROFILES {
        uuid id PK
        text display_name
        text email
    }
    SCHOOLS {
        uuid id PK
        text name
        text timezone
    }
    SCHOOL_MEMBERSHIPS {
        uuid id PK
        uuid school_id FK
        uuid profile_id FK
        text role
    }
    SCHOOL_INVITATIONS {
        uuid id PK
        uuid school_id FK
        text email
        text token_hash
        text status
        timestamptz expires_at
    }
    ACADEMIC_YEARS {
        uuid id PK
        uuid school_id FK
        text label
        date starts_on
        date ends_on
        bool is_current
    }
    CLASSES {
        uuid id PK
        uuid school_id FK
        uuid academic_year_id FK
        text name
        timestamptz archived_at
    }
    STUDENTS {
        uuid id PK
        uuid school_id FK
        text full_name
        timestamptz inactive_at
    }
    CLASS_STUDENTS {
        uuid id PK
        uuid school_id FK
        uuid class_id FK
        uuid student_id FK
        uuid academic_year_id FK
        text status
    }
    TEACHER_ASSIGNMENTS {
        uuid id PK
        uuid school_id FK
        uuid class_id FK
        uuid membership_id FK
        timestamptz ended_at
    }
    ATTENDANCE_SESSIONS {
        uuid id PK
        uuid school_id FK
        uuid class_id FK
        date session_date
        timestamptz submitted_at
    }
    ATTENDANCE_RECORDS {
        uuid id PK
        uuid school_id FK
        uuid session_id FK
        uuid student_id FK
        text status
        timestamptz corrected_at
    }
```

## Relationship rules the diagram cannot show

| # | Rule | Enforcement |
|---|---|---|
| R-01 | Every School-owned row's `school_id` must agree with the `school_id` of every row it references | Composite FKs, e.g. `class_students (class_id, school_id) → classes (id, school_id)` — requires `unique (id, school_id)` on referenced tables (DD-04) |
| R-02 | At most one Membership per (School, profile) | `unique (school_id, profile_id)` |
| R-03 | At most one current Academic year per School | partial `unique (school_id) where is_current` |
| R-04 | At most one active Enrollment per Student per Academic year (FR-STUDENT-03) | partial `unique (student_id, academic_year_id) where status = 'active'` |
| R-05 | At most one active Teacher assignment per (Class, Membership) | partial `unique (class_id, membership_id) where ended_at is null` |
| R-06 | At most one Attendance session per Class per date (AR-01) | `unique (class_id, session_date)` |
| R-07 | At most one Attendance record per Student per session | `unique (session_id, student_id)` |
| R-08 | One pending School invitation per (School, email) | partial `unique (school_id, email) where status = 'pending'` |
| R-09 | Attendance records only for students enrolled at submission time | Roster equality enforced inside `submit_attendance` (AR-02); the historical roster is reconstructable from `class_students` because enrollments are never deleted (DD-05) |

Full constraint listing with names: [DATABASE_CONSTRAINTS.md](DATABASE_CONSTRAINTS.md).
