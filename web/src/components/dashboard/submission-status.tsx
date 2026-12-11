"use client";

import type { ClassDaySummaryRow } from "@classpulse/shared";
import { ArrowRightIcon, SchoolIcon } from "lucide-react";
import Link from "next/link";

import { webRoutes } from "@classpulse/shared";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAssignments, useMembers } from "@/lib/api";

function submittedTime(submittedAt: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(new Date(submittedAt));
}

/** Empty-state block for a school with no classes. */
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
  // Teacher names per class come from active assignments + members.
  const assignments = useAssignments(schoolId);
  const members = useMembers(schoolId);
  const teacherByClass = new Map<string, string[]>();
  const nameByMembership = new Map(
    (members.data ?? []).map((m) => [m.id, m.profile?.display_name ?? m.profile?.email ?? ""]),
  );
  for (const a of assignments.data ?? []) {
    if (a.ended_at || !a.class?.id) continue;
    const name = nameByMembership.get(a.membership_id);
    if (!name) continue;
    teacherByClass.set(a.class.id, [...(teacherByClass.get(a.class.id) ?? []), name]);
  }

  if (!isLoading && !assignments.isLoading && rows.length === 0) {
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
      <CardContent className="pb-0">
        {isLoading || assignments.isLoading ? (
          <p className="pb-(--card-spacing) text-sm text-muted-foreground">Loading…</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                <TableHead className="text-[11px] font-medium uppercase tracking-wide">Class</TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wide">Status</TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wide">Teacher</TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wide">Last updated</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordered.map((row) => (
                <TableRow key={row.class_id}>
                  <TableCell className="font-medium">{row.class_name}</TableCell>
                  <TableCell>
                    {row.is_submitted ? (
                      <Badge className="border-transparent bg-status-present-bg text-status-present-text hover:bg-status-present-bg">
                        Submitted
                      </Badge>
                    ) : (
                      <Badge className="border-transparent bg-status-pending-bg text-status-pending-text hover:bg-status-pending-bg">
                        Not submitted
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-ink-secondary">
                    {teacherByClass.get(row.class_id)?.join(", ") ?? "—"}
                  </TableCell>
                  <TableCell className="tabular text-ink-secondary">
                    {row.is_submitted && row.submitted_at
                      ? submittedTime(row.submitted_at, timeZone)
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={webRoutes.attendance(schoolId, today)}
                      aria-label={`Open ${row.class_name} in the day view`}
                      className="flex size-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary"
                    >
                      <ArrowRightIcon aria-hidden="true" className="size-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
