import {
  BanknoteIcon,
  CalendarCheckIcon,
  ChartColumnIcon,
  LayoutDashboardIcon,
  SchoolIcon,
  SettingsIcon,
  UserCogIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";

import { webRoutes, type Role } from "@classpulse/shared";

export type NavItem = { href: string; label: string; icon: LucideIcon };

/** F16 / FR-NAV-01: navigation renders from the resolved role. Pure — tested in nav.test.ts. */
export function navFor(schoolId: string, role: Role): NavItem[] {
  const base: NavItem[] = [
    { href: webRoutes.dashboard(schoolId), label: "Dashboard", icon: LayoutDashboardIcon },
    { href: webRoutes.classes(schoolId), label: "Classes", icon: SchoolIcon },
    { href: webRoutes.attendance(schoolId), label: "Attendance", icon: CalendarCheckIcon },
    { href: webRoutes.settings(schoolId), label: "Settings", icon: SettingsIcon },
  ];
  if (role === "principal" || role === "vice_principal") {
    base.splice(2, 0, { href: webRoutes.students(schoolId), label: "Students", icon: UsersIcon });
    base.splice(3, 0, { href: webRoutes.teachers(schoolId), label: "Teachers", icon: UserCogIcon });
    base.splice(4, 0, { href: webRoutes.fees(schoolId), label: "Fees", icon: BanknoteIcon });
    base.splice(6, 0, { href: webRoutes.reports(schoolId), label: "Reports", icon: ChartColumnIcon });
  }
  return base;
}
