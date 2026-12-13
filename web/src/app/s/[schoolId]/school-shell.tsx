"use client";

import { useEffect, useState } from "react";
import {
  Building2Icon,
  CalendarCheckIcon,
  ChartColumnIcon,
  ChevronDownIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MenuIcon,
  SchoolIcon,
  SettingsIcon,
  SmartphoneIcon,
  UserCogIcon,
  UsersIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { roleLabel, webRoutes, type Role } from "@classpulse/shared";

import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/lib/auth-context";
import { useSchoolStore } from "@/lib/school-store";

/** F16 / FR-NAV-01: navigation renders from the resolved role. */
function navFor(schoolId: string, role: Role): Array<{ href: string; label: string; icon: LucideIcon }> {
  const base = [
    { href: webRoutes.dashboard(schoolId), label: "Dashboard", icon: LayoutDashboardIcon },
    { href: webRoutes.classes(schoolId), label: "Classes", icon: SchoolIcon },
    { href: webRoutes.attendance(schoolId), label: "Attendance", icon: CalendarCheckIcon },
    { href: webRoutes.settings(schoolId), label: "Settings", icon: SettingsIcon },
  ];
  if (role === "principal" || role === "vice_principal") {
    base.splice(2, 0, { href: webRoutes.students(schoolId), label: "Students", icon: UsersIcon });
    base.splice(3, 0, { href: webRoutes.teachers(schoolId), label: "Teachers", icon: UserCogIcon });
    base.splice(5, 0, { href: webRoutes.reports(schoolId), label: "Reports", icon: ChartColumnIcon });
  }
  return base;
}

function initialsOf(email: string): string {
  const [local] = email.split("@");
  const letters = local.replace(/[^a-zA-Z]/g, "").slice(0, 2) || "u";
  return letters.toUpperCase();
}

function Wordmark() {
  return (
    <span className="flex items-center gap-1.5 font-display text-lg font-bold tracking-tight">
      ClassPulse
      <span
        aria-hidden="true"
        className="size-2 rounded-full bg-brand shadow-[0_0_10px] shadow-brand/60"
      />
    </span>
  );
}

/** Current school context (F04) — switching happens via "All my Schools". */
function CurrentSchool({ schoolName, role }: { schoolName: string; role: Role }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[10px] border border-line bg-card px-3 py-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-brand/30 bg-brand-soft text-brand">
        <Building2Icon aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[13px] font-semibold text-ink-primary">{schoolName}</p>
        <p className="text-[11px] text-ink-muted">{roleLabel(role)}</p>
      </div>
    </div>
  );
}

function AccountMenu({ email, displayName, schoolName, timezone, onSchools, onSignOut, showName }: {
  email: string;
  displayName?: string | null;
  schoolName: string;
  timezone: string;
  onSchools: () => void;
  onSignOut: () => void;
  /** Sidebar footer variant: avatar + visible name (mockup .user-pill). */
  showName?: boolean;
}) {
  const name = displayName?.trim() || email;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={showName ? "min-w-0 justify-start gap-2 px-1" : "gap-1.5 px-1.5"}
        >
          <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full border border-line bg-card text-xs font-semibold text-ink-primary">
            {initialsOf(name)}
          </span>
          {showName && (
            <span className="min-w-0 truncate text-xs font-medium text-ink-primary">{name}</span>
          )}
          <ChevronDownIcon aria-hidden="true" className="size-3 shrink-0 text-ink-muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="min-w-0">
          <span className="block truncate text-sm font-medium text-ink-primary">{email}</span>
          <span className="block truncate text-xs font-normal text-ink-muted">
            {schoolName} · {timezone}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onSchools}>
          <Building2Icon aria-hidden="true" />
          All my Schools
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onSignOut}>
          <LogOutIcon aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SchoolShell({
  schoolId,
  schoolName,
  timezone,
  role,
  email,
  displayName,
  children,
}: {
  schoolId: string;
  schoolName: string;
  timezone: string;
  role: Role;
  email: string;
  displayName?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuth();
  const setActive = useSchoolStore((s) => s.setActive);
  // Drawer state is derived: it is open only on the route it was opened at,
  // so any navigation closes it without a reset effect.
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt !== null && openedAt === pathname;
  const openDrawer = () => setOpenedAt(pathname);
  const closeDrawer = () => setOpenedAt(null);

  // Workspace context is a UI filter only (GLOSSARY: never authorization).
  useEffect(() => {
    setActive({ schoolId, schoolName, role, timezone });
    return () => setActive(null);
  }, [schoolId, schoolName, role, timezone, setActive]);

  const nav = navFor(schoolId, role);

  return (
    <div className="min-h-screen bg-canvas">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-card/85 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
          onClick={() => (open ? closeDrawer() : openDrawer())}
        >
          <MenuIcon aria-hidden="true" className="size-5" />
        </Button>
        <Wordmark />
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
          <AccountMenu
            email={email}
            schoolName={schoolName}
            timezone={timezone}
            onSchools={() => router.push(webRoutes.schools())}
            onSignOut={() => void signOut()}
          />
        </div>
      </header>

      {/* Sidebar: fixed rail on lg+, slide-in drawer below (248px per mockup) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-line bg-subtle transition-transform duration-200 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-4 pb-3 pt-4">
          <Wordmark />
          <Button
            variant="ghost"
            size="icon"
            className="size-7 lg:hidden"
            aria-label="Close navigation"
            onClick={closeDrawer}
          >
            <XIcon aria-hidden="true" className="size-4" />
          </Button>
        </div>

        <div className="px-3">
          <CurrentSchool schoolName={schoolName} role={role} />
        </div>

        <nav
          className="flex-1 space-y-0.75 overflow-y-auto px-3 py-4"
          aria-label="School navigation"
        >
          {nav.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-[13.5px] font-medium transition-colors",
                  active
                    ? "border-brand/30 bg-brand-soft font-semibold text-brand"
                    : "border-transparent text-ink-secondary hover:bg-card hover:text-ink-primary",
                )}
              >
                <item.icon aria-hidden="true" className="size-4 shrink-0 opacity-85" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {role === "teacher" && (
          <div className="px-3 pb-3">
            <span className="inline-flex items-start gap-1.5 rounded-lg bg-pulse-soft px-3 py-2 text-xs leading-snug text-status-pending-text">
              <SmartphoneIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              Teacher view on web is read-only — submit attendance from the mobile app.
            </span>
          </div>
        )}

        <div className="hidden items-center justify-between gap-2 border-t border-line px-3 py-3 lg:flex">
          <AccountMenu
            email={email}
            displayName={displayName}
            schoolName={schoolName}
            timezone={timezone}
            showName
            onSchools={() => router.push(webRoutes.schools())}
            onSignOut={() => void signOut()}
          />
          <ThemeToggle />
        </div>
      </aside>

      {/* Drawer backdrop (mobile only) */}
      {open && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-ink-primary/40 lg:hidden"
          onClick={closeDrawer}
        />
      )}

      {/* Content: offset by the sidebar on lg+, fills the remaining width */}
      <div className="lg:pl-[248px]">
        <main className="w-full px-4 py-8 sm:px-6 lg:px-8 lg:pr-10">{children}</main>
      </div>
    </div>
  );
}
