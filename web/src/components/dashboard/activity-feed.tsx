"use client";

import type { AttendanceActivityItem } from "@classpulse/shared";
import { humanDate } from "@classpulse/shared";
import { CircleCheckIcon, PencilLineIcon } from "lucide-react";
import Link from "next/link";

import { webRoutes } from "@classpulse/shared";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function timeInTimeZone(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(new Date(instant));
}

export function ActivityFeed({
  schoolId,
  items,
  isLoading,
  timeZone,
}: {
  schoolId: string;
  items: AttendanceActivityItem[];
  isLoading: boolean;
  timeZone: string;
}) {
  const visible = items.slice(0, 6);

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle className="text-base">Recent activity</CardTitle>
        <CardDescription>Submissions and corrections from the last 7 days.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4 pb-(--card-spacing)">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : visible.length === 0 ? (
          <p className="text-sm text-ink-secondary">No submissions in the last 7 days.</p>
        ) : (
          <>
            <ul className="space-y-1">
              {visible.map((item, index) => (
                <li key={`${item.sessionId}-${item.kind}-${index}`}>
                  <Link
                    href={webRoutes.attendanceSession(schoolId, item.sessionId)}
                    className="-mx-2 flex items-start gap-3 rounded-md px-2 py-2 transition-colors hover:bg-subtle/60"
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
            <Link
              className="mt-auto text-sm text-brand hover:underline"
              href={webRoutes.attendance(schoolId)}
            >
              View all attendance
            </Link>
          </>
        )}
      </CardContent>
    </Card>
  );
}
