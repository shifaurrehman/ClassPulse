// Route builders — route lists are canonical in GLOSSARY.md §Routes.


const schoolBase = (schoolId: string) => `/s/${schoolId}`;

export const webRoutes = {
  login: (params?: { reset?: boolean; email?: string }) => {
    if (!params) return "/login";
    const q = new URLSearchParams();
    if (params.reset) q.set("reset", "1");
    if (params.email) q.set("email", params.email);
    return `/login?${q.toString()}`;
  },
  schools: () => "/schools",
  invite: (token?: string) =>
    token ? `/invite?token=${encodeURIComponent(token)}` : "/invite",
  dashboard: (schoolId: string) => `${schoolBase(schoolId)}/dashboard`,
  classes: (schoolId: string) => `${schoolBase(schoolId)}/classes`,
  students: (schoolId: string) => `${schoolBase(schoolId)}/students`,
  teachers: (schoolId: string) => `${schoolBase(schoolId)}/teachers`,
  attendance: (schoolId: string, date?: string) =>
    date
      ? `${schoolBase(schoolId)}/attendance?date=${date}`
      : `${schoolBase(schoolId)}/attendance`,
  attendanceSession: (schoolId: string, sessionId: string) =>
    `${schoolBase(schoolId)}/attendance?session=${sessionId}`,
  reports: (schoolId: string) => `${schoolBase(schoolId)}/reports`,
  settings: (schoolId: string) => `${schoolBase(schoolId)}/settings`,
  // F21 (#97): school-side fees — principal/VP only.
  fees: (schoolId: string) => `${schoolBase(schoolId)}/fees`,
};

export const mobileRoutes = {
  login: () => "/login",
  schools: () => "/schools",
  invite: (token?: string) =>
    token ? `/invite?token=${encodeURIComponent(token)}` : "/invite",
  dashboard: (schoolId: string) => `${schoolBase(schoolId)}/dashboard`,
  classes: (schoolId: string) => `${schoolBase(schoolId)}/classes`,
  attendance: (schoolId: string) => `${schoolBase(schoolId)}/attendance`,
  // AD-25 parity: management/report/settings routes (registered in
  // GLOSSARY §Routes; reports/settings screens land with their phases).
  students: (schoolId: string) => `${schoolBase(schoolId)}/students`,
  teachers: (schoolId: string) => `${schoolBase(schoolId)}/teachers`,
  reports: (schoolId: string) => `${schoolBase(schoolId)}/reports`,
  settings: (schoolId: string) => `${schoolBase(schoolId)}/settings`,
  // F21 (#98): mobile fee surfaces — principal/VP only.
  fees: (schoolId: string) => `${schoolBase(schoolId)}/fees`,
  // #73: mobile CSV import — a principal on the phone imports the roster
  // without touching the web app (AD-25 platform-independence).
  importStudents: (schoolId: string) => `${schoolBase(schoolId)}/import-students`,
  // AD-26 report drill-downs (stack screens; the range travels with the
  // deep link so the detail matches the hub's selected window).
  reportClass: (schoolId: string, classId: string, fromIso: string, toIso: string) =>
    `${schoolBase(schoolId)}/report-class?classId=${classId}&from=${fromIso}&to=${toIso}`,
  reportStudent: (schoolId: string, studentId: string, fromIso: string, toIso: string) =>
    `${schoolBase(schoolId)}/report-student?studentId=${studentId}&from=${fromIso}&to=${toIso}`,
  reportTeacher: (schoolId: string, teacherId: string, fromIso: string, toIso: string) =>
    `${schoolBase(schoolId)}/report-teacher?teacherId=${teacherId}&from=${fromIso}&to=${toIso}`,
};
