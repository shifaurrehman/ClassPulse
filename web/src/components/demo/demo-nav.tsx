"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "cn";

/** Demo sub-navigation (issue #51): the read-only surfaces, link-addressed
 *  so a prospect can walk the school. Client island only to mark the
 *  active tab via usePathname. */
const TABS = [
  { href: "/demo", label: "Dashboard" },
  { href: "/demo/attendance", label: "Attendance" },
  { href: "/demo/students", label: "Students" },
  { href: "/demo/reports", label: "Reports" },
] as const;

export function DemoNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Demo school sections" className="border-b border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-6 py-2.5 sm:px-8">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
                active
                  ? "bg-brand-soft text-brand-text"
                  : "text-ink-secondary hover:bg-subtle hover:text-ink-primary",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
