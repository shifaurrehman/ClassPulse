// TanStack Query key factory — GLOSSARY.md §Query key convention:
// [domain, schoolId?, entity, params?] — every school-scoped key contains
// the schoolId. FR-SCHOOL-06: switching schools clears ['school'] subtree.

export const qk = {
  /** School-scoped subtree — remove() this on school switch. */
  schoolTree: ["school"] as const,

  schools: ["schools"] as const,
  profile: ["profile"] as const,

  school: (schoolId: string) => ({
    tree: ["school", schoolId] as const,
    classes: ["school", schoolId, "classes"] as const,
    myClasses: ["school", schoolId, "my-classes"] as const,
    students: ["school", schoolId, "students"] as const,
    student: (studentId: string) =>
      ["school", schoolId, "students", studentId] as const,
    roster: (classId: string) =>
      ["school", schoolId, "roster", classId] as const,
    members: ["school", schoolId, "members"] as const,
    invitations: ["school", schoolId, "invitations"] as const,
    assignments: ["school", schoolId, "assignments"] as const,
    enrollments: ["school", schoolId, "enrollments"] as const,
    year: ["school", schoolId, "academic-year"] as const,
    billing: ["school", schoolId, "billing"] as const,
    feeHeads: ["school", schoolId, "fee-heads"] as const,
    feeAssignments: ["school", schoolId, "fee-assignments"] as const,
    feeInvoices: (periodKey?: string, classId?: string) =>
      ["school", schoolId, "fee-invoices", periodKey ?? "*", classId ?? "*"] as const,
    invoices: ["school", schoolId, "invoices"] as const,
    attendance: ["school", schoolId, "attendance"] as const,
    summary: (isoDate: string) =>
      ["school", schoolId, "attendance", isoDate] as const,
    session: (sessionId: string) =>
      ["school", schoolId, "attendance", "session", sessionId] as const,
    teacherAttendance: (isoDate: string) =>
      ["school", schoolId, "attendance", "teacher", isoDate] as const,
    history: (fromIso: string, toIso: string) =>
      ["school", schoolId, "history", fromIso, toIso] as const,
    trend: (fromIso: string, toIso: string) =>
      ["school", schoolId, "attendance", "trend", fromIso, toIso] as const,
    attendanceRange: (fromIso: string, toIso: string) =>
      ["school", schoolId, "attendance", "range", fromIso, toIso] as const,
    teacherAttendanceRange: (fromIso: string, toIso: string) =>
      ["school", schoolId, "attendance", "teacher-range", fromIso, toIso] as const,
    studentHistory: (studentId: string, fromIso: string, toIso: string) =>
      ["school", schoolId, "student-history", studentId, fromIso, toIso] as const,
    submittedToday: (isoDate: string) =>
      ["school", schoolId, "submitted", isoDate] as const,
  }),
};
