"use client";

import type { ClassDaySummaryRow, TeacherAssignment } from "@classpulse/shared";
import { GraduationCapIcon } from "lucide-react";
import Link from "next/link";

import { webRoutes } from "@classpulse/shared";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Thin present/late/absent proportion bar under each class card. */
function StatusSplit({ row }: { row: ClassDaySummaryRow }) {
  const total = (row.present_count ?? 0) + (row.late_count ?? 0) + (row.absent_count ?? 0);
  if (!row.is_submitted || total === 0) return null;
  const pct = (n: number) => `${(n / total) * 100}%`;
  return (
    <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
      <span className="bg-status-present-text" style={{ width: pct(row.present_count ?? 0) }} />
      <span className="bg-status-pending-text" style={{ width: pct(row.late_count ?? 0) }} />
      <span className="bg-status-absent-text" style={{ width: pct(row.absent_count ?? 0) }} />
    </div>
  );
}

export function MyClasses({
  schoolId,
  assignments,
  summaryRows,
  isLoading,
}: {
  schoolId: string;
  assignments: TeacherAssignment[];
  summaryRows: ClassDaySummaryRow[];
  isLoading: boolean;
}) {
  const byClassId = new Map(summaryRows.map((r) => [r.class_id, r]));
  const submittedCount = assignments.filter(
    (a) => a.class && byClassId.get(a.class.id)?.is_submitted,
  ).length;
  const total = assignments.length;
  const pct = total > 0 ? Math.round((submittedCount / total) * 100) : 0;

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">My classes</CardTitle>
            <CardDescription>
              Today&apos;s status per class. Submit attendance from the mobile app.
            </CardDescription>
          </div>
          {total > 0 && (
            <span className="text-sm text-ink-secondary">
              <span className="font-medium tabular text-ink-primary">{submittedCount}</span> of{" "}
              <span className="tabular">{total}</span> submitted
            </span>
          )}
        </div>
        {total > 0 && (
          <div
            className="h-2 overflow-hidden rounded-full bg-brand-soft"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={submittedCount}
            aria-label={`${submittedCount} of ${total} classes submitted today`}
          >
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </CardHeader>
      <CardContent className="pb-(--card-spacing)">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : assignments.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand-text">
              <GraduationCapIcon aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-ink-primary">No classes assigned to you yet</p>
              <p className="text-sm text-ink-secondary">
                Attendance appears here once a principal assigns you a class.
              </p>
            </div>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {assignments.map((a) => {
              const row = a.class ? byClassId.get(a.class.id) : undefined;
              return (
                <li
                  key={a.id}
                  className="flex flex-col gap-2.5 rounded-lg border border-line bg-surface p-3.5 transition-colors hover:bg-subtle/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      className="truncate text-sm font-medium text-ink-primary hover:underline"
                      href={webRoutes.attendance(schoolId)}
                    >
                      {a.class?.name ?? "Class"}
                    </Link>
                    {row?.is_submitted ? (
                      <Badge className="border-transparent bg-status-present-bg text-status-present-text hover:bg-status-present-bg">
                        Submitted
                      </Badge>
                    ) : (
                      <Badge className="border-transparent bg-status-pending-bg text-status-pending-text hover:bg-status-pending-bg">
                        Not submitted
                      </Badge>
                    )}
                  </div>
                  {row && <StatusSplit row={row} />}
                  <Link
                    className="text-xs text-ink-muted hover:text-ink-primary hover:underline"
                    href={webRoutes.attendance(schoolId)}
                  >
                    View history
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
