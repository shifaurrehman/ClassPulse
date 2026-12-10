"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { humanDate, schoolToday, webRoutes } from "@classpulse/shared";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDaySummary, useMyTeacherAssignments } from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";

export default function DashboardPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const active = useSchoolStore((s) => s.active);
  const role = active?.role;
  // Display-only local date (AR-08: the RPC always re-derives the authoritative
  // date from schools.timezone).
  const today = schoolToday(active?.timezone ?? "UTC");
  const summary = useDaySummary(schoolId, today);
  const myClasses = useMyTeacherAssignments(schoolId);

  const submitted = (summary.data ?? []).filter((r) => r.is_submitted);
  const notSubmitted = (summary.data ?? []).filter((r) => !r.is_submitted);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Today ({humanDate(today)}) per the School&apos;s calendar.
        </p>
      </div>

      {role === "teacher" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">My classes</CardTitle>
            <CardDescription>
              Classes with an active Teacher assignment for you. Submit attendance from the mobile app.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(myClasses.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No classes assigned to you yet.
              </p>
            ) : (
              <ul className="space-y-1 text-sm">
                {(myClasses.data ?? []).map((a) => (
                  <li key={a.id} className="flex items-center justify-between rounded-md border px-3 py-2">
                    <span>{a.class?.name ?? "Class"}</span>
                    <Link
                      className="text-muted-foreground hover:underline"
                      href={webRoutes.attendance(schoolId)}
                    >
                      View history →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Classes</CardDescription>
                <CardTitle className="text-2xl tabular-nums">{(summary.data ?? []).length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Submitted today</CardDescription>
                <CardTitle className="text-2xl tabular-nums">{submitted.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Not submitted</CardDescription>
                <CardTitle className="text-2xl tabular-nums text-status-pending-text">{notSubmitted.length}</CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base">Today&apos;s attendance</CardTitle>
                <CardDescription>Per-class status for {humanDate(today)}.</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={webRoutes.attendance(schoolId, today)}>Open day view</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {summary.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : (summary.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No active classes yet — create one under Classes.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Class</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Roster</TableHead>
                      <TableHead className="text-right">Present</TableHead>
                      <TableHead className="text-right">Absent</TableHead>
                      <TableHead className="text-right">Late</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {notSubmitted.concat(submitted).map((row) => (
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
                        <TableCell className="text-right tabular-nums">{row.total_students ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums text-status-present-text">{row.present_count ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums text-status-absent-text">{row.absent_count ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums text-status-pending-text">{row.late_count ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
