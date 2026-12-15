import { describe, expect, it } from "vitest";

import type { AttendanceRangeSession, TeacherAttendanceRangeSession } from "./reports";
import {
  LOW_ATTENDANCE_THRESHOLD,
  classRows,
  classSessionLog,
  rateOf,
  studentRows,
  studentTimeline,
  teacherRows,
  teacherSubmissionRows,
} from "./reports";

function session(
  date: string,
  classId: string,
  records: Array<{ student_id: string; status: string }>,
  submittedAt?: string,
): AttendanceRangeSession {
  return {
    id: `${date}-${classId}`,
    class_id: classId,
    session_date: date,
    submitted_at: submittedAt ?? `${date}T09:30:00Z`,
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

describe("classRows", () => {
  const classes = [
    { id: "c1", name: "Grade 5 - A" },
    { id: "c2", name: "Grade 6 - B" },
  ];
  const enrollments = [
    { student_id: "s1", class_id: "c1", status: "active" },
    { student_id: "s2", class_id: "c1", status: "active" },
    { student_id: "s2", class_id: "c2", status: "ended" }, // ended → not roster
    { student_id: "s3", class_id: "c2", status: "active" },
  ];
  // c1: s1 perfect, s2 mostly absent (flagged). c2: one healthy session.
  const sessions = [
    session("2026-12-10", "c1", [
      { student_id: "s1", status: "present" },
      { student_id: "s2", status: "absent" },
    ]),
    session("2026-12-11", "c1", [
      { student_id: "s1", status: "present" },
      { student_id: "s2", status: "absent" },
    ]),
    session("2026-12-11", "c2", [{ student_id: "s3", status: "present" }]),
  ];

  it("aggregates per class: roster, sessions, P/L/A, flagged students", () => {
    const rows = classRows(sessions, classes, enrollments);
    const c1 = rows.find((r) => r.classId === "c1");
    expect(c1).toMatchObject({
      className: "Grade 5 - A",
      rosterSize: 2,
      sessionsHeld: 2,
      present: 2,
      absent: 2,
      rate: 0.5,
      flaggedStudents: 1,
      lastRecorded: "2026-12-11",
    });
    expect(rows.find((r) => r.classId === "c2")).toMatchObject({
      rosterSize: 1,
      rate: 1,
      flaggedStudents: 0,
    });
  });

  it("includes classes with zero sessions and sorts them first (no data = top attention)", () => {
    const rows = classRows(sessions, [...classes, { id: "c3", name: "Grade 7 - C" }], enrollments);
    expect(rows[0]).toMatchObject({ classId: "c3", sessionsHeld: 0, rate: null, rosterSize: 0 });
  });

  it("sorts classes with data by rate ascending (most at-risk first)", () => {
    const rows = classRows(sessions, classes, enrollments);
    expect(rows.filter((r) => r.rate !== null).map((r) => r.classId)).toEqual(["c1", "c2"]);
  });
});

describe("classSessionLog", () => {
  const sessions = [
    session("2026-12-10", "c1", [{ student_id: "s1", status: "present" }], "2026-12-10T09:00:00Z"),
    // submitted the next school-local day (UTC) → late
    session("2026-12-09", "c1", [{ student_id: "s1", status: "absent" }], "2026-12-10T07:00:00Z"),
    session("2026-12-10", "c2", [{ student_id: "s2", status: "late" }]),
  ];

  it("logs one class newest-first with on-time vs next-day submission", () => {
    const log = classSessionLog(sessions, "c1", "UTC");
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({ date: "2026-12-10", onTime: true, present: 1 });
    expect(log[1]).toMatchObject({ date: "2026-12-09", onTime: false, absent: 1 });
  });

  it("honours the school timezone when deciding on-time", () => {
    // 2026-12-10T19:30Z is already 2026-12-11 00:30 in Karachi (+05:00) → late there.
    const late = [session("2026-12-10", "c1", [], "2026-12-10T19:30:00Z")];
    expect(classSessionLog(late, "c1", "UTC")[0].onTime).toBe(true);
    expect(classSessionLog(late, "c1", "Asia/Karachi")[0].onTime).toBe(false);
  });
});

describe("studentTimeline", () => {
  const classNames = new Map([
    ["c1", "Grade 5 - A"],
    ["c2", "Grade 6 - B"],
  ]);
  const sessions = [
    session("2026-12-10", "c1", [
      { student_id: "s1", status: "present" },
      { student_id: "s2", status: "absent" },
    ]),
    session("2026-12-12", "c2", [{ student_id: "s1", status: "late" }]),
  ];

  it("builds the per-day status history for one student, newest first", () => {
    const timeline = studentTimeline(sessions, "s1", classNames);
    expect(timeline).toEqual([
      { date: "2026-12-12", className: "Grade 6 - B", status: "late" },
      { date: "2026-12-10", className: "Grade 5 - A", status: "present" },
    ]);
  });

  it("returns an empty timeline for a student with no records", () => {
    expect(studentTimeline(sessions, "ghost", classNames)).toEqual([]);
  });
});

describe("teacherSubmissionRows", () => {
  const assignments = [
    { membership_id: "m1", class_id: "c1", ended_at: null },
    { membership_id: "m1", class_id: "c2", ended_at: null },
    { membership_id: "m2", class_id: "c3", ended_at: null },
    { membership_id: "m2", class_id: "c4", ended_at: "2026-12-01T00:00:00Z" }, // ended → ignored
  ];
  const sessions = [
    session("2026-12-10", "c1", [], "2026-12-10T09:00:00Z"), // m1 on-time
    session("2026-12-11", "c1", [], "2026-12-12T07:00:00Z"), // m1 next-day
    session("2026-12-10", "c3", [], "2026-12-10T10:00:00Z"), // m2 on-time
    // c2 (m1's other class) never submits; 12-10 + 12-11 = 2 school days
  ];

  it("counts submissions and on-time per teacher over their active classes", () => {
    const rows = teacherSubmissionRows(sessions, assignments, "UTC");
    expect(rows.get("m1")).toMatchObject({
      assignedClasses: 2,
      submissions: 2,
      expected: 4, // 2 school days × 2 classes
      onTime: 1,
      onTimeRate: 0.5,
    });
    expect(rows.get("m2")).toMatchObject({
      assignedClasses: 1,
      submissions: 1,
      expected: 2,
      onTime: 1,
      onTimeRate: 1,
    });
  });

  it("excludes ended assignments entirely", () => {
    const rows = teacherSubmissionRows(sessions, assignments, "UTC");
    expect(rows.get("m2")?.assignedClasses).toBe(1);
  });

  it("handles a teacher with no sessions in range", () => {
    const rows = teacherSubmissionRows([], assignments, "UTC");
    expect(rows.get("m1")).toMatchObject({ submissions: 0, expected: 0, onTimeRate: null });
  });
});