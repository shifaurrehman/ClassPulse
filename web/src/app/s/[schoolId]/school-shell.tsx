"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { webRoutes, type Role } from "@classpulse/shared";

import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth-context";
import { useClearSchoolCache, useMySchools } from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";

/** F16 / FR-NAV-01: navigation renders from the resolved role. */
function navFor(schoolId: string, role: Role) {
  const base = [
    { href: webRoutes.dashboard(schoolId), label: "Dashboard" },
    { href: webRoutes.classes(schoolId), label: "Classes" },
    { href: webRoutes.attendance(schoolId), label: "Attendance" },
  ];
  if (role === "principal") {
    base.splice(2, 0, { href: webRoutes.students(schoolId), label: "Students" });
    base.splice(3, 0, { href: webRoutes.teachers(schoolId), label: "Teachers" });
  }
  return base;
}

export function SchoolShell({
  schoolId,
  schoolName,
  timezone,
  role,
  email,
  children,
}: {
  schoolId: string;
  schoolName: string;
  timezone: string;
  role: Role;
  email: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuth();
  const { data: memberships } = useMySchools();
  const clearCache = useClearSchoolCache();
  const setActive = useSchoolStore((s) => s.setActive);
  const [menuOpen, setMenuOpen] = useState(false);

  // Workspace context is a UI filter only (GLOSSARY: never authorization).
  useEffect(() => {
    setActive({ schoolId, schoolName, role, timezone });
    return () => setActive(null);
  }, [schoolId, schoolName, role, timezone, setActive]);

  const nav = navFor(schoolId, role);

  const switchSchool = (nextId: string) => {
    if (nextId === schoolId) return;
    clearCache(); // FR-SCHOOL-06
    router.push(webRoutes.dashboard(nextId));
  };

  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
          <span className="font-semibold">ClassPulse</span>

          {/* School switcher (F04) */}
          <Select value={schoolId} onValueChange={switchSchool}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Switch School" />
            </SelectTrigger>
            <SelectContent>
              {(memberships ?? []).map((m) => (
                <SelectItem key={m.school.id} value={m.school.id}>
                  {m.school.name} · {m.role === "principal" ? "Principal" : "Teacher"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <nav className="order-3 flex w-full flex-wrap gap-1 sm:order-none sm:w-auto">
            {nav.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <ThemeToggle />
            <div className="relative">
              <Button variant="ghost" size="sm" onClick={() => setMenuOpen((v) => !v)}>
                {email}
              </Button>
              {menuOpen && (
                <div className="absolute right-0 z-10 mt-1 w-48 rounded-md border bg-popover p-1 shadow-md">
                  <div className="px-2 py-1.5 text-xs text-muted-foreground">
                    {schoolName} · {timezone}
                  </div>
                  <button
                    className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                    onClick={() => router.push(webRoutes.schools())}
                  >
                    All my Schools
                  </button>
                  <button
                    className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                    onClick={() => void signOut()}
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        {role === "teacher" && (
          <div className="mx-auto max-w-5xl px-4 pb-2 text-xs text-muted-foreground">
            Teacher view on web is read-only — submit attendance from the mobile app.
          </div>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
