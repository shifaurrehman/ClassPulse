import { describe, expect, it } from "vitest";

import type { AttendanceRangeSession, TeacherAttendanceRangeSession } from "@/lib/api";
import { LOW_ATTENDANCE_THRESHOLD, rateOf, studentRows, teacherRows } from "@/lib/reports";

function session(
  date: string,
  classId: string,
  records: Array<{ student_id: string; status: string }>,
): AttendanceRangeSession {
  return {
    id: `${date}-${classId}`,
    class_id: classId,
    session_date: date,
    attendance_records: records,
  } as AttendanceRangeSession;
}

describe("rateOf", () => {
  it("counts late as present (school policy)", () => {
    expect(rateOf({ present: 3, late: 1, absent: 1 })).toBe(0.8);
    expect(rateOf({ present: 0, late: 2, absent: 0 })).toBe(1);
  });
  it("returns null on an empty tally", () => {
    expect(rateOf({ present: 0, late: 0, absent: 0 })).toBeNull();
  });
  it("threshold constant is 90%", () => {
    expect(LOW_ATTENDANCE_THRESHOLD).toBe(0.9);
  });
});

describe("studentRows", () => {
  const students = [
    { id: "s1", full_name: "Aisha Khan", inactive_at: null },
    { id: "s2", full_name: "Bilal Ahmed", inactive_at: null },
    { id: "s3", full_name: "Left School", inactive_at: "2026-11-01" },
  ];
  const enrollments = [
    { student_id: "s1", class_id: "c1", status: "active" },
    { student_id: "s2", class_id: "c2", status: "active" },
    { student_id: "s1", class_id: "c2", status: "ended" }, // superseded, must be ignored
  ];
  const classNames = new Map([
    ["c1", "Grade 3 - A"],
    ["c2", "Grade 4 - B"],
  ]);

  const sessions = [
    session("2026-12-10", "c1", [
      { student_id: "s1", status: "present" },
      { student_id: "s1", status: "present" },
    ]),
    session("2026-12-12", "c1", [
      { student_id: "s1", status: "present" },
      { student_id: "s1", status: "present" },
      { student_id: "s1", status: "present" },
      { student_id: "s1", status: "present" },
      { student_id: "s1", status: "present" },
      { student_id: "s1", status: "present" },
      { student_id: "s1", status: "present" },
      { student_id: "s1", status: "absent" },
    ]),
    session("2026-12-11", "c2", [
      { student_id: "s2", status: "absent" },
      { student_id: "s2", status: "absent" },
      { student_id: "s2", status: "absent" },
      { student_id: "s2", status: "absent" },
    ]),
  ];

  it("aggregates per student, resolves class from the active enrollment only", () => {
    const rows = studentRows(sessions, students, enrollments, classNames);
    const aisha = rows.find((r) => r.studentId === "s1");
    expect(aisha).toMatchObject({
      studentName: "Aisha Khan",
      className: "Grade 3 - A",
      present: 9,
      absent: 1,
      rate: 0.9,
    });
  });

  it("flags below-threshold students and sorts them first (at-risk order)", () => {
    const rows = studentRows(sessions, students, enrollments, classNames);
    expect(rows[0].studentId).toBe("s2"); // 0% rate
    expect(rows[0].lowAttendance).toBe(true);
    expect(rows[1].studentId).toBe("s1"); // exactly 90% → not flagged
    expect(rows[1].lowAttendance).toBe(false);
  });

  it("records the most recent session date per student", () => {
    const rows = studentRows(sessions, students, enrollments, classNames);
    expect(rows.find((r) => r.studentId === "s1")?.lastRecorded).toBe("2026-12-12");
    expect(rows.find((r) => r.studentId === "s2")?.lastRecorded).toBe("2026-12-11");
  });

  it("falls back gracefully for unknown students and missing enrollments", () => {
    const rows = studentRows(
      [session("2026-12-10", "c9", [{ student_id: "ghost", status: "present" }])],
      students,
      enrollments,
      classNames,
    );
    expect(rows[0]).toMatchObject({ studentName: "Unknown student", className: "—" });
  });
});

describe("teacherRows", () => {
  const members: Array<{
    id: string;
    profile?: { display_name?: string; email?: string } | null;
  }> = [
    { id: "m1", profile: { display_name: "Taylor Reyes" } },
    { id: "m2", profile: { email: "morgan@demo.test" } }, // name missing → email fallback
    { id: "m3", profile: null }, // no profile at all → filtered from name map
  ];
  const sessions = [
    {
      id: "t1",
      session_date: "2026-12-12",
      teacher_attendance_records: [
        { membership_id: "m1", status: "present" },
        { membership_id: "m2", status: "absent" },
      ],
    },
    {
      id: "t2",
      session_date: "2026-12-13",
      teacher_attendance_records: [
        { membership_id: "m1", status: "present" },
        { membership_id: "m2", status: "late" },
      ],
    },
  ] as unknown as TeacherAttendanceRangeSession[];

  it("tallies per membership, resolves names, sorts best rate first", () => {
    const rows = teacherRows(sessions, members);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ membershipId: "m1", teacherName: "Taylor Reyes", present: 2, rate: 1 });
    expect(rows[1]).toMatchObject({ membershipId: "m2", teacherName: "morgan@demo.test", late: 1, absent: 1, rate: 0.5 });
  });

  it("keeps the latest recorded date", () => {
    expect(teacherRows(sessions, members).every((r) => r.lastRecorded === "2026-12-13")).toBe(true);
  });
});
