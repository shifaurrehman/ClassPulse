// Reports (F18) — pure aggregation helpers over AttendanceRangeSession /
// TeacherAttendanceRangeSession. No fetching, no side effects: every report
// derives from the same cached range read (web/src/lib/api.ts).

import type { AttendanceRangeSession, TeacherAttendanceRangeSession } from "@/lib/api";

export const LOW_ATTENDANCE_THRESHOLD = 0.9;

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

function daysBetween(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00Z`);
  const to = new Date(`${toIso}T00:00:00Z`);
  return Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
}

export interface DailyRow {
  date: string;
  present: number;
  late: number;
  absent: number;
  rate: number | null;
  submittedSessions: number;
}

export function dailyRows(sessions: AttendanceRangeSession[]): DailyRow[] {
  const byDate = new Map<string, DailyRow>();
  for (const s of sessions) {
    const row =
      byDate.get(s.session_date) ??
      ({ date: s.session_date, ...emptyTally(), rate: null, submittedSessions: 0 } as DailyRow);
    for (const r of s.attendance_records ?? []) addStatus(row, r.status);
    row.submittedSessions += 1;
    byDate.set(s.session_date, row);
  }
  const rows = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  for (const row of rows) row.rate = rateOf(row);
  return rows;
}

export interface ClassRow {
  classId: string;
  className: string;
  daysSubmitted: number;
  present: number;
  late: number;
  absent: number;
  rate: number | null;
}

export function classRows(sessions: AttendanceRangeSession[]): ClassRow[] {
  const byClass = new Map<string, ClassRow>();
  for (const s of sessions) {
    const name = s.class?.name ?? "Class";
    const row =
      byClass.get(s.class_id) ??
      ({ classId: s.class_id, className: name, daysSubmitted: 0, ...emptyTally(), rate: null } as ClassRow);
    for (const r of s.attendance_records ?? []) addStatus(row, r.status);
    row.daysSubmitted += 1;
    byClass.set(s.class_id, row);
  }
  const rows = [...byClass.values()];
  for (const row of rows) row.rate = rateOf(row);
  return rows.sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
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
        } as StudentRow);
      addStatus(row, r.status);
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
        } as TeacherRow);
      addStatus(row, r.status);
      byMembership.set(r.membership_id, row);
    }
  }
  const rows = [...byMembership.values()];
  for (const row of rows) row.rate = rateOf(row);
  return rows.sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
}

export interface SubmissionRow {
  classId: string;
  className: string;
  daysSubmitted: number;
  daysExpected: number;
  missedDays: number;
  lastSubmittedAt: string | null;
}

export function submissionRows(
  sessions: AttendanceRangeSession[],
  activeClasses: Array<{ id: string; name: string }>,
  fromIso: string,
  toIso: string,
): SubmissionRow[] {
  const expected = daysBetween(fromIso, toIso);
  const byClass = new Map<string, SubmissionRow>();
  for (const c of activeClasses) {
    byClass.set(c.id, {
      classId: c.id,
      className: c.name,
      daysSubmitted: 0,
      daysExpected: expected,
      missedDays: expected,
      lastSubmittedAt: null,
    });
  }
  for (const s of sessions) {
    const row =
      byClass.get(s.class_id) ??
      ({
        classId: s.class_id,
        className: s.class?.name ?? "Class",
        daysSubmitted: 0,
        daysExpected: expected,
        missedDays: expected,
        lastSubmittedAt: null,
      } as SubmissionRow);
    row.daysSubmitted += 1;
    row.missedDays = Math.max(0, expected - row.daysSubmitted);
    if (!row.lastSubmittedAt || s.submitted_at > row.lastSubmittedAt) {
      row.lastSubmittedAt = s.submitted_at;
    }
    byClass.set(s.class_id, row);
  }
  // Most-missed first (action-first ordering).
  return [...byClass.values()].sort((a, b) => b.missedDays - a.missedDays || a.className.localeCompare(b.className));
}
