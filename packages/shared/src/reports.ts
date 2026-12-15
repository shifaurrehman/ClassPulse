// Reports (F18) — pure aggregation over the range read-models. Shared by
// web + mobile (AD-25): no fetching, no side effects; every report derives
// from the same cached range reads (each app's api layer).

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