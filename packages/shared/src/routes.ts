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
};
