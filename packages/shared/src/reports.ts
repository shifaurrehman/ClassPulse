// Reports (F18) — pure aggregation over the range read-models. Shared by
// web + mobile (AD-25): no fetching, no side effects; every report derives
// from the same cached range reads (each app's api layer).

import { isoDateInTimeZone } from "./dates";

export const LOW_ATTENDANCE_THRESHOLD = 0.9;

/** F18 range read: one class's attendance sessions with their records. */
export interface AttendanceRangeSession {
  id: string;
  class_id: string;
  session_date: string;
  submitted_at: string;
  class?: { id: string; name: string } | null;
  attendance_records: Array<{ student_id: string; status: string }>;
}

/** F18 range read: teacher attendance sessions with their records (AD-19). */
export interface TeacherAttendanceRangeSession {
  id: string;
  session_date: string;
  submitted_at: string;
  teacher_attendance_records: Array<{ membership_id: string; status: string }>;
}

/** F18 range read: teacher → class assignments (submission discipline). */
export interface TeacherAssignmentLike {
  membership_id: string;
  class_id: string;
  ended_at: string | null;
}

type StatusTally = { present: number; late: number; absent: number };

function emptyTally(): StatusTally {
  return { present: 0, late: 0, absent: 0 };
}

function addStatus(tally: StatusTally, status: string) {
  if (status === "present") tally.present += 1;
  else if (status === "late") tally.late += 1;
  else if (status === "absent") tally.absent += 1;
}

export function rateOf(tally: { present: number; late: number; absent: number }): number | null {
  const total = tally.present + tally.late + tally.absent;
  return total > 0 ? (tally.present + tally.late) / total : null;
}

export interface StudentRow {
  studentId: string;
  studentName: string;
  className: string;
  present: number;
  late: number;
  absent: number;
  rate: number | null;
  lowAttendance: boolean;
  /** Date of the student's most recent record within the range. */
  lastRecorded: string | null;
}

export function studentRows(
  sessions: AttendanceRangeSession[],
  students: Array<{ id: string; full_name: string; inactive_at: string | null }>,
  enrollments: Array<{ student_id: string; class_id: string; status: string }>,
  classNames: Map<string, string>,
): StudentRow[] {
  // Current class per student from the latest active enrollment.
  const classByStudent = new Map<string, string>();
  for (const e of enrollments) {
    if (e.status === "active") classByStudent.set(e.student_id, e.class_id);
  }

  const byStudent = new Map<string, StudentRow>();
  for (const s of sessions) {
    for (const r of s.attendance_records ?? []) {
      const row =
        byStudent.get(r.student_id) ??
        ({
          studentId: r.student_id,
          studentName: "",
          className: "",
          ...emptyTally(),
          rate: null,
          lowAttendance: false,
          lastRecorded: null,
        } as StudentRow);
      addStatus(row, r.status);
      if (!row.lastRecorded || s.session_date > row.lastRecorded) {
        row.lastRecorded = s.session_date;
      }
      byStudent.set(r.student_id, row);
    }
  }

  const nameById = new Map(students.map((s) => [s.id, s]));
  const rows: StudentRow[] = [];
  for (const [studentId, row] of byStudent) {
    const student = nameById.get(studentId);
    const classId = classByStudent.get(studentId);
    row.studentName = student?.full_name ?? "Unknown student";
    row.className = classId ? (classNames.get(classId) ?? "—") : "—";
    row.rate = rateOf(row);
    row.lowAttendance = row.rate !== null && row.rate < LOW_ATTENDANCE_THRESHOLD;
    rows.push(row);
  }
  // Most at-risk first (null rate = no data, sorts last).
  return rows.sort((a, b) => (a.rate ?? 2) - (b.rate ?? 2));
}

export interface TeacherRow {
  membershipId: string;
  teacherName: string;
  present: number;
  late: number;
  absent: number;
  rate: number | null;
  /** Date of the teacher's most recent record within the range. */
  lastRecorded: string | null;
}

export function teacherRows(
  sessions: TeacherAttendanceRangeSession[],
  members: Array<{ id: string; profile?: { display_name?: string; email?: string } | null }>,
): TeacherRow[] {
  const nameById = new Map(
    (members ?? [])
      .filter((m) => m.profile)
      .map((m) => [m.id, m.profile?.display_name ?? m.profile?.email ?? ""]),
  );
  const byMembership = new Map<string, TeacherRow>();
  for (const s of sessions) {
    for (const r of s.teacher_attendance_records ?? []) {
      const row =
        byMembership.get(r.membership_id) ??
        ({
          membershipId: r.membership_id,
          teacherName: nameById.get(r.membership_id) ?? "Teacher",
          ...emptyTally(),
          rate: null,
          lastRecorded: null,
        } as TeacherRow);
      addStatus(row, r.status);
      if (!row.lastRecorded || s.session_date > row.lastRecorded) {
        row.lastRecorded = s.session_date;
      }
      byMembership.set(r.membership_id, row);
    }
  }

  const rows = [...byMembership.values()];
  for (const row of rows) row.rate = rateOf(row);
  return rows.sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
}

// ---------------------------------------------------------------------------
// Class reports (F18 "class comparison" — the Classes tab and its drill-down).
// ---------------------------------------------------------------------------

export interface ClassRow {
  classId: string;
  className: string;
  /** Active enrollments (roster size). */
  rosterSize: number;
  /** Sessions with records in the range. */
  sessionsHeld: number;
  present: number;
  late: number;
  absent: number;
  rate: number | null;
  /** Enrolled students below the attendance threshold in this class. */
  flaggedStudents: number;
  lastRecorded: string | null;
}

/** One row per class — the all-classes comparison. Every class passed in
 *  appears, even with zero sessions (a class that never submits is the top
 *  problem, so null-rate classes sort FIRST — the inverse of studentRows,
 *  where null means "likely inactive"). */
export function classRows(
  sessions: AttendanceRangeSession[],
  classes: Array<{ id: string; name: string }>,
  enrollments: Array<{ student_id: string; class_id: string; status: string }>,
): ClassRow[] {
  const rosterByClass = new Map<string, number>();
  for (const e of enrollments) {
    if (e.status !== "active") continue;
    rosterByClass.set(e.class_id, (rosterByClass.get(e.class_id) ?? 0) + 1);
  }

  // Per class: overall tally + per-student tally (for the flagged count).
  const tallyByClass = new Map<string, StatusTally>();
  const studentsByClass = new Map<string, Map<string, StatusTally>>();
  const sessionsByClass = new Map<string, number>();
  const lastByClass = new Map<string, string>();
  for (const s of sessions) {
    const tally = (tallyByClass.get(s.class_id) ?? emptyTally());
    const students = studentsByClass.get(s.class_id) ?? new Map<string, StatusTally>();
    for (const r of s.attendance_records ?? []) {
      addStatus(tally, r.status);
      const student = students.get(r.student_id) ?? emptyTally();
      addStatus(student, r.status);
      students.set(r.student_id, student);
    }
    tallyByClass.set(s.class_id, tally);
    studentsByClass.set(s.class_id, students);
    sessionsByClass.set(s.class_id, (sessionsByClass.get(s.class_id) ?? 0) + 1);
    const last = lastByClass.get(s.class_id);
    if (!last || s.session_date > last) lastByClass.set(s.class_id, s.session_date);
  }

  const rows: ClassRow[] = classes.map((c) => {
    const tally = tallyByClass.get(c.id) ?? emptyTally();
    let flaggedStudents = 0;
    for (const studentTally of studentsByClass.get(c.id)?.values() ?? []) {
      const rate = rateOf(studentTally);
      if (rate !== null && rate < LOW_ATTENDANCE_THRESHOLD) flaggedStudents += 1;
    }
    return {
      classId: c.id,
      className: c.name,
      rosterSize: rosterByClass.get(c.id) ?? 0,
      sessionsHeld: sessionsByClass.get(c.id) ?? 0,
      present: tally.present,
      late: tally.late,
      absent: tally.absent,
      rate: rateOf(tally),
      flaggedStudents,
      lastRecorded: lastByClass.get(c.id) ?? null,
    };
  });

  // Most attention first: no data at all, then lowest rate; ties by name.
  return rows.sort((a, b) => {
    if (a.rate === null && b.rate !== null) return -1;
    if (a.rate !== null && b.rate === null) return 1;
    if (a.rate !== null && b.rate !== null && a.rate !== b.rate) return a.rate - b.rate;
    return a.className.localeCompare(b.className);
  });
}

// ---------------------------------------------------------------------------
// Drill-down detail (class session log, student day-by-day timeline).
// ---------------------------------------------------------------------------

export interface ClassSessionLogRow {
  sessionId: string;
  date: string;
  submittedAt: string | null;
  /** Submitted on the same school-local calendar day as the session. */
  onTime: boolean | null;
  present: number;
  late: number;
  absent: number;
}

/** Session-by-session log for one class, newest first. */
export function classSessionLog(
  sessions: AttendanceRangeSession[],
  classId: string,
  timeZone = "UTC",
): ClassSessionLogRow[] {
  return sessions
    .filter((s) => s.class_id === classId)
    .map((s) => {
      const tally = emptyTally();
      for (const r of s.attendance_records ?? []) addStatus(tally, r.status);
      return {
        sessionId: s.id,
        date: s.session_date,
        submittedAt: s.submitted_at ?? null,
        onTime: s.submitted_at
          ? isoDateInTimeZone(new Date(s.submitted_at), timeZone) === s.session_date
          : null,
        ...tally,
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export interface StudentDayEntry {
  date: string;
  className: string;
  status: string;
}

/** Day-by-day status timeline for one student, newest first. */
export function studentTimeline(
  sessions: AttendanceRangeSession[],
  studentId: string,
  classNames: Map<string, string>,
): StudentDayEntry[] {
  const entries: StudentDayEntry[] = [];
  for (const s of sessions) {
    for (const r of s.attendance_records ?? []) {
      if (r.student_id !== studentId) continue;
      entries.push({
        date: s.session_date,
        className: classNames.get(s.class_id) ?? "—",
        status: r.status,
      });
    }
  }
  return entries.sort((a, b) => (a.date < b.date ? 1 : -1));
}

// ---------------------------------------------------------------------------
// Teacher submission discipline (F18): did the teacher's classes get their
// attendance in, and on time?
// ---------------------------------------------------------------------------

export interface TeacherSubmissionRow {
  membershipId: string;
  /** Currently-active class assignments. */
  assignedClasses: number;
  /** Sessions submitted for those classes in the range. */
  submissions: number;
  /** schoolDays × assignedClasses — a proxy: any date on which any class in
   *  the school recorded a session counts as a school day. */
  expected: number;
  onTime: number;
  onTimeRate: number | null;
}

/** Submission discipline per teacher, keyed by membership id. */
export function teacherSubmissionRows(
  sessions: AttendanceRangeSession[],
  assignments: TeacherAssignmentLike[],
  timeZone = "UTC",
): Map<string, TeacherSubmissionRow> {
  // School days: distinct dates with at least one session school-wide.
  const schoolDays = new Set(sessions.map((s) => s.session_date)).size;

  // Per class: submission count + on-time count.
  const byClass = new Map<string, { total: number; onTime: number }>();
  for (const s of sessions) {
    const entry = byClass.get(s.class_id) ?? { total: 0, onTime: 0 };
    entry.total += 1;
    if (
      s.submitted_at &&
      isoDateInTimeZone(new Date(s.submitted_at), timeZone) === s.session_date
    ) {
      entry.onTime += 1;
    }
    byClass.set(s.class_id, entry);
  }

  const rows = new Map<string, TeacherSubmissionRow>();
  for (const a of assignments) {
    if (a.ended_at !== null) continue;
    const row =
      rows.get(a.membership_id) ??
      ({ membershipId: a.membership_id, assignedClasses: 0, submissions: 0, expected: 0, onTime: 0, onTimeRate: null } as TeacherSubmissionRow);
    row.assignedClasses += 1;
    const classEntry = byClass.get(a.class_id);
    if (classEntry) {
      row.submissions += classEntry.total;
      row.onTime += classEntry.onTime;
    }
    rows.set(a.membership_id, row);
  }
  for (const row of rows.values()) {
    row.expected = schoolDays * row.assignedClasses;
    row.onTimeRate = row.submissions > 0 ? row.onTime / row.submissions : null;
  }
  return rows;
}