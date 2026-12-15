"use client";

import type { AttendanceActivityItem } from "@classpulse/shared";
import { humanDate, webRoutes } from "@classpulse/shared";
import { CircleCheckIcon, PencilLineIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { cn } from "cn";

import { ArcMeter } from "@/components/dashboard/arc-meter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function timeInTimeZone(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(new Date(instant));
}

/**
 * Recent Activity card with an arc-meter headline (dashboard right column).
 * All numbers arrive as props from real queries — nothing fabricated.
 */
export function ActivityFeed({
  schoolId,
  items,
  isLoading,
  timeZone,
  todayRate,
  weekLogged,
  weekExpected,
  pendingClasses,
}: {
  schoolId: string;
  items: AttendanceActivityItem[];
  isLoading: boolean;
  timeZone: string;
  /** (present+late)/total for today; null when nothing submitted yet. */
  todayRate: number | null;
  /** Sessions logged this week and the expected maximum (classes × 7 days). */
  weekLogged: number;
  weekExpected: number;
  /** Classes that haven't submitted today. */
  pendingClasses: number;
}) {
  const [mode, setMode] = useState<"ontime" | "log">("ontime");
  const visible = items.slice(0, 4);
  const logRate = weekExpected > 0 ? Math.min(100, (weekLogged / weekExpected) * 100) : null;

  return (
    <Card className="flex flex-col">
      <CardHeader className="gap-2">
        <div className="flex flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-base">Recent Activity</CardTitle>
            <CardDescription>Submissions and corrections from the last 7 days.</CardDescription>
          </div>
          {/* On-Time / 7d Log toggle */}
          <span className="flex shrink-0 rounded-lg border border-line bg-subtle p-0.5">
            {(
              [
                ["ontime", "On-Time"],
                ["log", "7d Log"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={mode === key}
                onClick={() => setMode(key)}
                className={cn(
                  "rounded-md px-2 py-1 text-xs font-medium transition-colors",
                  mode === key
                    ? "bg-brand-soft text-ink-primary"
                    : "text-ink-muted hover:text-ink-primary",
                )}
              >
                {label}
              </button>
            ))}
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3 pb-(--card-spacing)">
        <div className="rounded-xl border border-line bg-subtle/50 p-3">
          <ArcMeter
            value={mode === "ontime" ? todayRate : logRate}
            label={mode === "ontime" ? "Attendance today" : "Sessions logged"}
          />
          <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-line pt-2 text-center text-[11px]">
            <div className="rounded-lg px-1.5 py-1 transition-colors hover:bg-subtle">
              <div className="text-ink-muted">Logged</div>
              <div className="mt-0.5 font-semibold tabular text-ink-primary">
                <span className="tabular">{weekLogged}</span>
                <span className="text-ink-muted"> / {weekExpected}</span>
              </div>
            </div>
            <div className="rounded-lg px-1.5 py-1 transition-colors hover:bg-subtle">
              <div className="text-ink-muted">On-Time</div>
              <div className="mt-0.5 font-semibold tabular text-status-present-text">
                {todayRate === null ? "—" : `${Math.round(todayRate)}%`}
              </div>
            </div>
            <div className="rounded-lg px-1.5 py-1 transition-colors hover:bg-subtle">
              <div className="text-ink-muted">Pending</div>
              <div className="mt-0.5 font-semibold tabular text-status-pending-text">
                {pendingClasses} class{pendingClasses === 1 ? "" : "es"}
              </div>
            </div>
          </div>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : visible.length === 0 ? (
          <p className="text-sm text-ink-secondary">No submissions in the last 7 days.</p>
        ) : (
          <ul className="space-y-1">
            {visible.map((item, index) => (
              <li key={`${item.sessionId}-${item.kind}-${index}`}>
                <Link
                  href={webRoutes.attendanceSession(schoolId, item.sessionId)}
                  className="-mx-2 flex items-start gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-subtle/60"
                >
                  <span
                    className={
                      item.kind === "submitted"
                        ? "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-status-present-bg text-status-present-text"
                        : "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-pulse-soft text-status-pending-text"
                    }
                  >
                    {item.kind === "submitted" ? (
                      <CircleCheckIcon aria-hidden="true" className="size-4" />
                    ) : (
                      <PencilLineIcon aria-hidden="true" className="size-4" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-ink-primary">
                      {item.kind === "submitted" ? "Attendance submitted" : "Correction applied"} —{" "}
                      {item.className}
                    </span>
                    <span className="block text-xs tabular text-ink-muted">
                      {humanDate(item.sessionDate)} · {timeInTimeZone(item.at, timeZone)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link
          className="mt-auto text-sm text-brand-text hover:underline"
          href={webRoutes.attendance(schoolId)}
        >
          View all activity
        </Link>
      </CardContent>
    </Card>
  );
}
