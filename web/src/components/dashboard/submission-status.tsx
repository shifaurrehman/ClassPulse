"use client";

import type { ClassDaySummaryRow } from "@classpulse/shared";
import { ArrowRightIcon, SchoolIcon } from "lucide-react";
import Link from "next/link";

import { webRoutes } from "@classpulse/shared";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function submittedTime(submittedAt: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(new Date(submittedAt));
}

/** Empty-state block shared by the submission and table cards. */
function EmptyClasses({ schoolId }: { schoolId: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
        <SchoolIcon aria-hidden="true" className="size-5" />
      </span>
      <div>
        <p className="text-sm font-medium text-ink-primary">No classes yet</p>
        <p className="text-sm text-ink-secondary">Attendance appears once a class exists.</p>
      </div>
      <Button asChild size="sm">
        <Link href={webRoutes.classes(schoolId)}>Create a class</Link>
      </Button>
    </div>
  );
}

export function SubmissionStatus({
  schoolId,
  rows,
  today,
  timeZone,
  isLoading,
}: {
  schoolId: string;
  rows: ClassDaySummaryRow[];
  today: string;
  timeZone: string;
  isLoading: boolean;
}) {
  if (!isLoading && rows.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Submission status</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyClasses schoolId={schoolId} />
        </CardContent>
      </Card>
    );
  }

  const submitted = rows.filter((r) => r.is_submitted);
  const notSubmitted = rows.filter((r) => !r.is_submitted);
  const pct = rows.length > 0 ? Math.round((submitted.length / rows.length) * 100) : 0;
  const ordered = notSubmitted.concat(submitted); // action-first

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Submission status</CardTitle>
            <CardDescription>Classes that still owe today&apos;s attendance sort first.</CardDescription>
          </div>
          <span className="text-sm text-ink-secondary">
            <span className="font-medium tabular text-ink-primary">{submitted.length}</span> of{" "}
            <span className="tabular">{rows.length}</span> submitted
          </span>
        </div>
        {/* Same-ramp meter: brand fill on a brand-soft track. */}
        <div
          className="h-2 overflow-hidden rounded-full bg-brand-soft"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={rows.length}
          aria-valuenow={submitted.length}
          aria-label={`${submitted.length} of ${rows.length} classes submitted today`}
        >
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </CardHeader>
      <CardContent className="pb-(--card-spacing)">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <ul className="divide-y divide-(--border)">
            {ordered.map((row) => (
              <li key={row.class_id}>
                <Link
                  href={webRoutes.attendance(schoolId, today)}
                  className="group -mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-subtle/60"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="truncate text-sm font-medium text-ink-primary">{row.class_name}</span>
                    {row.is_submitted && row.submitted_at ? (
                      <span className="shrink-0 text-xs tabular text-ink-muted">
                        {submittedTime(row.submitted_at, timeZone)}
                      </span>
                    ) : (
                      <Badge className="border-transparent bg-status-pending-bg text-status-pending-text hover:bg-status-pending-bg">
                        Not submitted
                      </Badge>
                    )}
                  </span>
                  <ArrowRightIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
