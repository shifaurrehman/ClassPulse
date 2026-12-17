import { z } from "zod";

import {
  classRows,
  rateOf,
  type AttendanceRangeSession,
  type ClassRow,
} from "@classpulse/shared";

import raw from "@/demo/snapshot.json";

/** The public read-only demo (issue #51, AD-27) renders from this static
 *  snapshot — exported from the real-flow-seeded demo school by
 *  scripts/export_demo_snapshot.sh. No session, no client writes: "read-only"
 *  is true by construction. Accessors are pure and computed once. */

const snapshotSchema = z.object({
  exported_at: z.string(),
  school: z.object({ name: z.string(), timezone: z.string() }),
  year_label: z.string(),
  classes: z.array(
    z.object({ id: z.string(), name: z.string(), archived_at: z.string().nullable() }),
  ),
  students: z.array(
    z.object({ id: z.string(), full_name: z.string(), inactive_at: z.string().nullable() }),
  ),
  enrollments: z.array(
    z.object({ class_id: z.string(), student_id: z.string(), status: z.string() }),
  ),
  sessions: z.array(
    z.object({
      id: z.string(),
      class_id: z.string(),
      session_date: z.string(),
      submitted_at: z.string(),
      submitted_by: z.string(),
    }),
  ),
  records: z.array(
    z.object({ session_id: z.string(), student_id: z.string(), status: z.string() }),
  ),
  teacher_sessions: z.array(
    z.object({
      id: z.string(),
      session_date: z.string(),
      submitted_by: z.string(),
    }),
  ),
  teacher_records: z.array(
    z.object({ session_id: z.string(), membership_id: z.string(), status: z.string() }),
  ),
  members: z.array(
    z.object({
      id: z.string(),
      profile_id: z.string(),
      role: z.string(),
      display_name: z.string(),
    }),
  ),
});

export const demoSnapshot = snapshotSchema.parse(raw);

/** Sessions in the shape the shared reports aggregations expect. */
export const demoSessions: AttendanceRangeSession[] = demoSnapshot.sessions.map((session) => ({
  id: session.id,
  class_id: session.class_id,
  session_date: session.session_date,
  submitted_at: session.submitted_at,
  attendance_records: demoSnapshot.records
    .filter((record) => record.session_id === session.id)
    .map((record) => ({ student_id: record.student_id, status: record.status })),
}));

export const demoActiveClasses = demoSnapshot.classes.filter((c) => c.archived_at === null);
export const demoActiveStudents = demoSnapshot.students.filter((s) => s.inactive_at === null);
export const demoClassNameById = new Map(demoSnapshot.classes.map((c) => [c.id, c.name]));
export const demoMemberNameByProfile = new Map(
  demoSnapshot.members.map((m) => [m.profile_id, m.display_name]),
);
export const demoTeacherMembers = demoSnapshot.members.filter((m) => m.role === "teacher");

/** The latest school day that has any submission — the "today" of the demo. */
export const demoLatestDate = demoSnapshot.sessions.reduce(
  (latest, s) => (s.session_date > latest ? s.session_date : latest),
  demoSnapshot.sessions[0]?.session_date ?? "",
);

function tallyFor(date: string) {
  let present = 0;
  let late = 0;
  let absent = 0;
  for (const s of demoSessions) {
    if (s.session_date !== date) continue;
    for (const r of s.attendance_records) {
      if (r.status === "present") present++;
      else if (r.status === "late") late++;
      else absent++;
    }
  }
  return { present, late, absent };
}

export const demoLatestTally = tallyFor(demoLatestDate);
export const demoLatestRate = rateOf(demoLatestTally);

/** School-days present in the snapshot, ascending (for the trend spark). */
export const demoDates = [...new Set(demoSnapshot.sessions.map((s) => s.session_date))].sort();

/** Per-day attendance rate for the trend spark (oldest → newest). */
export const demoTrend = demoDates.map((date) => rateOf(tallyFor(date)));

/** Classes with/without a session on the demo's latest day. */
export const demoLatestSessionByClass = new Map(
  demoSessions.filter((s) => s.session_date === demoLatestDate).map((s) => [s.class_id, s]),
);
export const demoUnsubmittedClasses = demoActiveClasses.filter(
  (c) => !demoLatestSessionByClass.has(c.id),
);

/** Teacher attendance on the latest day (the dashboard's teacher KPI). */
export const demoTeachersPresent = (() => {
  const latestTeacherSession = demoSnapshot.teacher_sessions.find(
    (s) => s.session_date === demoLatestDate,
  );
  if (!latestTeacherSession) return null;
  const records = demoSnapshot.teacher_records.filter(
    (r) => r.session_id === latestTeacherSession.id,
  );
  return records.filter((r) => r.status === "present").length;
})();

/** Latest five submissions (the dashboard activity feed). */
export const demoRecentSubmissions = [...demoSessions]
  .sort((a, b) => (a.submitted_at < b.submitted_at ? 1 : -1))
  .slice(0, 5)
  .map((s) => ({
    key: s.id,
    className: demoClassNameById.get(s.class_id) ?? "",
    teacher: demoMemberNameByProfile.get(
      demoSnapshot.sessions.find((x) => x.id === s.id)?.submitted_by ?? "",
    ),
    time: new Date(s.submitted_at).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: demoSnapshot.school.timezone,
    }),
  }));

/** All-classes comparison via the shared aggregation (reports page). */
export const demoClassRows: ClassRow[] = classRows(
  demoSessions,
  demoActiveClasses.map((c) => ({ id: c.id, name: c.name })),
  demoSnapshot.enrollments,
);

/** Per-student rate across the snapshot; below 90% = flagged. */
export const demoAtRiskStudents = (() => {
  const classByStudent = new Map<string, string>();
  for (const e of demoSnapshot.enrollments) {
    if (e.status === "active") classByStudent.set(e.student_id, e.class_id);
  }
  const tallyByStudent = new Map<string, { present: number; late: number; absent: number }>();
  for (const s of demoSessions) {
    for (const r of s.attendance_records) {
      const tally = tallyByStudent.get(r.student_id) ?? { present: 0, late: 0, absent: 0 };
      if (r.status === "present") tally.present++;
      else if (r.status === "late") tally.late++;
      else tally.absent++;
      tallyByStudent.set(r.student_id, tally);
    }
  }
  return demoActiveStudents
    .map((student) => {
      const tally = tallyByStudent.get(student.id);
      const rate = tally ? rateOf(tally) : null;
      return {
        id: student.id,
        name: student.full_name,
        className: demoClassNameById.get(classByStudent.get(student.id) ?? "") ?? "—",
        rate,
      };
    })
    .filter((row) => row.rate !== null && row.rate < 0.9)
    .sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0));
})();

/** The roster the demo Students page shows: active students + class name. */
export const demoRoster = demoActiveStudents
  .map((student) => {
    const enrollment = demoSnapshot.enrollments.find(
      (e) => e.student_id === student.id && e.status === "active",
    );
    return {
      id: student.id,
      name: student.full_name,
      className: enrollment ? (demoClassNameById.get(enrollment.class_id) ?? "—") : "Not enrolled",
    };
  })
  .sort((a, b) => a.className.localeCompare(b.className) || a.name.localeCompare(b.name));
