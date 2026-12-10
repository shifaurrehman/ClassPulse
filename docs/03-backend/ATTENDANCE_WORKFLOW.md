# Attendance Workflow

| | |
|---|---|
| **Status** | ✅ Written — Phase 3 (Chunk 1) |
| **Audience** | Implementing developer, QA |
| **Depends on** | [../02-database/RPC_FUNCTIONS.md](../02-database/RPC_FUNCTIONS.md), [API_CONTRACTS.md](API_CONTRACTS.md), [../00-foundation/MVP_SCOPE.md](../00-foundation/MVP_SCOPE.md#attendance-rules) |
| **Feeds** | `05-features/ATTENDANCE.md` (planned), `05-features/DASHBOARDS_AND_REPORTING.md` (planned), `07-testing/INTEGRATION_TESTS.md` (planned) |

## Purpose

End-to-end sequences for daily attendance: submission (Teacher, mobile), overview (Principal), and correction (Principal, web). Each rule in AR-01…AR-10 maps to an enforcement point listed at the bottom — if a reviewer asks "where is AR-xx enforced?", the table answers.

## 1. Submission (Teacher, mobile)

```mermaid
sequenceDiagram
    participant T as Teacher (mobile)
    participant Q as TanStack Query cache
    participant P as PostgREST
    participant F as submit_attendance (txn)

    T->>Q: open class for today
    Q->>P: roster select (active class_students)
    P-->>T: roster, every student defaulted "present" (AR-03)
    T->>T: tap exceptions → absent / late
    T->>P: rpc submit_attendance(p_class_id, p_session_date, p_records)
    P->>F: JWT → auth.uid()
    F->>F: active assignment? (AR-07)
    F->>F: date = school-local today? (AR-08)
    F->>F: roster set equality (AR-02)
    F->>F: insert session on conflict do nothing (AR-01)
    alt conflict
        F-->>T: error classpulse.already_submitted (AR-05)
    else ok
        F->>F: bulk insert records
        F-->>T: session_id + counts (AR-04: one txn)
        T->>Q: invalidate day summary → "Submitted" badge
    end
```

Key client behaviors: offline state → block submit with explicit message (AR-09, NFR-COMP-01); already_submitted → surface as read-only "submitted" state (no edit path exists, by design).

## 2. Day overview (Principal)

```mermaid
sequenceDiagram
    participant PR as Principal (web/mobile)
    participant P as PostgREST
    participant S as class_day_summary (invoker)
    PR->>P: rpc class_day_summary(p_school_id, p_date)
    P->>S: RLS applies to reads
    S-->>PR: per class: is_submitted, P/A/L counts, total
```

Unsubmitted classes sort to the top. Drilling into a submitted class loads its `attendance_records` (plain RLS select — [API_CONTRACTS.md](API_CONTRACTS.md#2-table-reads-postgrest-selects-under-rls)).

## 3. Correction (Principal, web)

```mermaid
sequenceDiagram
    participant PR as Principal (web)
    participant P as PostgREST
    participant C as correct_attendance (txn)
    PR->>P: open session → records list
    PR->>P: rpc correct_attendance(p_session_id, [{record_id, status}], p_note)
    P->>C: JWT → auth.uid()
    C->>C: principal of session's school? (AR-06)
    C->>C: update only changed rows + stamp corrected_by/at/note
    C->>C: stamp session.last_corrected_*
    C-->>PR: updated rows (diff visible in UI)
```

No time window (AD-08); audit columns are the record of change (AD-07). Corrections never delete — only update status and stamp.

## 4. Historical integrity (no sequence — invariants)

When a Student is deactivated or transferred, or a Teacher assignment ends: **nothing is deleted** (DD-05). Sessions and records keep their `student_id`/`submitted_by` FKs; roster at submission time is reconstructable from `class_students` history (R-09, NFR-INT-02). Archived classes stop new submissions (`class_archived`) but remain fully readable.

## 5. Rule → enforcement map

| Rule | Enforced by |
|---|---|
| AR-01 one session/class/date | `uq_attendance_sessions_class_date` + step 6 of `submit_attendance` |
| AR-02 all active students, exact set | roster-equality check, step 5 |
| AR-03 default present | client renders defaults; server validates the submitted set |
| AR-04 atomic submit | single PL/pgSQL transaction = one function call |
| AR-05 no teacher overwrite | no UPDATE path anywhere + `already_submitted` |
| AR-06 principal correction, audited | `correct_attendance` role check + audit stamps |
| AR-07 assigned classes only | step 2 membership+assignment check (RLS mirrors it for reads) |
| AR-08 school-local date | step 3 comparison vs `schools.timezone` |
| AR-09 connectivity required | client gate; nothing queued offline |
| AR-10 no direct client writes | no write policies + table-level revokes ([RLS hardening](../02-database/RLS_POLICIES.md#5-hardening-below-rls)) |
