"use client";

import type { AttendanceTrendPoint, ClassDaySummaryRow } from "@classpulse/shared";
import { addDays, humanDate, schoolToday, webRoutes } from "@classpulse/shared";
import {
  CheckCheckIcon,
  Clock3Icon,
  GaugeIcon,
  GraduationCapIcon,
  UserCheckIcon,
  UserXIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";

import { cn } from "cn";

import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { AttendanceTrendChart } from "@/components/dashboard/attendance-trend-chart";
import { KpiRowSkeleton } from "@/components/dashboard/dashboard-skeletons";
import { KpiTile, type KpiDelta } from "@/components/dashboard/kpi-tile";
import { MyClasses } from "@/components/dashboard/my-classes";
import { SubmissionStatus } from "@/components/dashboard/submission-status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAttendanceTrend, useDaySummary, useMyTeacherAssignments, useTeacherAttendance } from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";

type Totals = { present: number; late: number; absent: number; total: number };

function totalsFor(rows: ClassDaySummaryRow[]): Totals {
  const totals = rows
    .filter((r) => r.is_submitted)
    .reduce<Totals>(
      (acc, r) => ({
        present: acc.present + (r.present_count ?? 0),
        late: acc.late + (r.late_count ?? 0),
        absent: acc.absent + (r.absent_count ?? 0),
        total: 0,
      }),
      { present: 0, late: 0, absent: 0, total: 0 },
    );
  totals.total = totals.present + totals.late + totals.absent;
  return totals;
}

function rateOf(t: Totals): number | null {
  return t.total > 0 ? Math.round(((t.present + t.late) / t.total) * 100) : null;
}

/** Delta pill text/direction; null when there is nothing to compare against. */
function delta(current: number, prev: number, goodWhenUp: boolean, suffix = ""): KpiDelta | null {
  const diff = current - prev;
  if (diff === 0) return null;
  return {
    text: `${diff > 0 ? "+" : "−"}${Math.abs(diff)}${suffix}`,
    direction: diff > 0 ? "up" : "down",
    good: goodWhenUp ? diff > 0 : diff < 0,
  };
}

function greetingFor(timeZone: string): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** One orchestrated load sequence: bands enter in order, staggered 60ms. */
function Section({ index, className, children }: { index: number; className?: string; children: React.ReactNode }) {
  return (
    <section
      className={cn(
        "motion-safe:animate-in fade-in-0 slide-in-from-bottom-2 duration-300 fill-mode-both",
        className,
      )}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      {children}
    </section>
  );
}

function DashboardHeader({ schoolName, today, timeZone }: { schoolName: string; today: string; timeZone: string }) {
  return (
    <div>
      <h1 className="font-display text-2xl font-semibold tracking-tight">
        {greetingFor(timeZone)}, {schoolName}
      </h1>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span>{humanDate(today)}</span>
        <span className="rounded-full border border-line bg-subtle px-2 py-0.5 text-xs text-ink-muted">
          {timeZone}
        </span>
      </p>
    </div>
  );
}

function InlineRowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  );
}

function TodayTable({
  schoolId,
  rows,
  today,
  isLoading,
}: {
  schoolId: string;
  rows: ClassDaySummaryRow[];
  today: string;
  isLoading: boolean;
}) {
  const router = useRouter();
  const submitted = rows.filter((r) => r.is_submitted);
  const notSubmitted = rows.filter((r) => !r.is_submitted);
  const ordered = notSubmitted.concat(submitted);
  const totals = totalsFor(rows);
  const attended = totals.present + totals.late;
  const pct = totals.total > 0 ? Math.round((attended / totals.total) * 100) : 0;

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Today&apos;s attendance</CardTitle>
            <CardDescription>Per-class status for {humanDate(today)}.</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href={webRoutes.attendance(schoolId, today)}>Open day view</Link>
          </Button>
        </div>
        {totals.total > 0 ? (
          <div className="flex items-center gap-3">
            <div
              className="h-2 flex-1 overflow-hidden rounded-full bg-brand-soft"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={totals.total}
              aria-valuenow={attended}
              aria-label={`${attended} of ${totals.total} students attended today`}
            >
              <div
                className="h-full rounded-full bg-brand transition-[width] duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="shrink-0 text-sm text-ink-secondary">
              <span className="font-medium tabular text-ink-primary">{attended}</span> of{" "}
              <span className="tabular">{totals.total}</span> attended
            </span>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Attendance appears here as classes submit.</p>
        )}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <InlineRowsSkeleton />
        ) : rows.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            No active classes yet — create one under Classes.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                <TableHead className="text-[11px] font-medium uppercase tracking-wide">Class</TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wide">Status</TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Roster</TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Present</TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Absent</TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Late</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordered.map((row) => (
                <TableRow
                  key={row.class_id}
                  className="cursor-pointer transition-colors"
                  onClick={() => router.push(webRoutes.attendance(schoolId, today))}
                >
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
  );
}

function rateSeries(points: AttendanceTrendPoint[]): Array<number | null> {
  return points.map((p) => (p.total > 0 ? Math.round(((p.present + p.late) / p.total) * 100) : null));
}

export default function DashboardPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const active = useSchoolStore((s) => s.active);
  const role = active?.role;
  const timeZone = active?.timezone ?? "UTC";
  // Display-only local date (AR-08: the RPC always re-derives the authoritative
  // date from schools.timezone).
  const today = schoolToday(timeZone);
  const yesterday = addDays(today, -1);
  const weekAgo = addDays(today, -6);

  const summary = useDaySummary(schoolId, today);
  const summaryPrev = useDaySummary(schoolId, yesterday);
  const trend = useAttendanceTrend(schoolId, weekAgo, today);
  const teacherAttendance = useTeacherAttendance(schoolId, today);
  const myClasses = useMyTeacherAssignments(schoolId);

  const totals = useMemo(() => totalsFor(summary.data ?? []), [summary.data]);
  const prevTotals = useMemo(() => totalsFor(summaryPrev.data ?? []), [summaryPrev.data]);
  const hasYesterday = prevTotals.total > 0;
  const rate = rateOf(totals);
  const prevRate = rateOf(prevTotals);

  const myClassIds = useMemo(
    () => new Set((myClasses.data ?? []).map((a) => a.class?.id).filter(Boolean) as string[]),
    [myClasses.data],
  );
  const myRows = useMemo(
    () => (summary.data ?? []).filter((r) => myClassIds.has(r.class_id)),
    [summary.data, myClassIds],
  );

  // Teacher attendance KPIs (AD-19): undefined until the day's submission
  // exists — the tiles render "—", never a fake zero.
  const teacherRecords = teacherAttendance.data?.records;
  const teachersPresent = teacherRecords?.filter((r) => r.status === "present").length ?? null;
  const teachersAbsent = teacherRecords?.filter((r) => r.status === "absent").length ?? null;

  return (
    <div className="space-y-6">
      <DashboardHeader schoolName={active?.schoolName ?? "ClassPulse"} today={today} timeZone={timeZone} />

      {role === "teacher" ? (
        <>
          <Section index={0}>
            <div className="grid gap-4 sm:grid-cols-3">
              <KpiTile
                label="My classes"
                icon={GraduationCapIcon}
                value={(myClasses.data ?? []).length}
                delta={null}
              />
              <KpiTile
                label="Submitted today"
                icon={CheckCheckIcon}
                value={myRows.filter((r) => r.is_submitted).length}
                delta={null}
              />
              <KpiTile
                label="Not submitted"
                icon={Clock3Icon}
                value={myRows.filter((r) => !r.is_submitted).length}
                delta={null}
              />
            </div>
          </Section>
          <Section index={1}>
            <MyClasses
              schoolId={schoolId}
              assignments={myClasses.data ?? []}
              summaryRows={summary.data ?? []}
              isLoading={summary.isLoading || myClasses.isLoading}
            />
          </Section>
        </>
      ) : (
        <>
          <Section index={0}>
            {summary.isLoading ? (
              <KpiRowSkeleton tiles={5} />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <KpiTile
                  label="Attendance rate"
                  icon={GaugeIcon}
                  value={rate}
                  format={(n) => `${n}%`}
                  delta={
                    rate !== null && prevRate !== null && hasYesterday
                      ? delta(rate, prevRate, true, " pp")
                      : null
                  }
                  spark={rateSeries(trend.data?.points ?? [])}
                />
                <KpiTile
                  label="Present"
                  icon={UsersIcon}
                  value={totals.total > 0 ? totals.present : null}
                  delta={hasYesterday ? delta(totals.present, prevTotals.present, true) : null}
                  spark={(trend.data?.points ?? []).map((p) => p.present)}
                />
                <KpiTile
                  label="Absent"
                  icon={UserXIcon}
                  value={totals.total > 0 ? totals.absent : null}
                  delta={hasYesterday ? delta(totals.absent, prevTotals.absent, false) : null}
                  spark={(trend.data?.points ?? []).map((p) => p.absent)}
                />
                <KpiTile
                  label="Teachers present"
                  icon={UserCheckIcon}
                  value={teachersPresent}
                  delta={null}
                />
                <KpiTile
                  label="Teachers absent"
                  icon={UserXIcon}
                  value={teachersAbsent}
                  delta={null}
                />
              </div>
            )}
          </Section>

          <Section index={1}>
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">Last 7 days</CardTitle>
                  <CardDescription>Daily attendance composition across the School.</CardDescription>
                </CardHeader>
                <CardContent className="pb-(--card-spacing)">
                  <AttendanceTrendChart
                    points={trend.data?.points ?? []}
                    isLoading={trend.isLoading}
                  />
                </CardContent>
              </Card>
              <ActivityFeed
                schoolId={schoolId}
                items={trend.data?.activity ?? []}
                isLoading={trend.isLoading}
                timeZone={timeZone}
              />
            </div>
          </Section>

          <Section index={2}>
            <SubmissionStatus
              schoolId={schoolId}
              rows={summary.data ?? []}
              today={today}
              timeZone={timeZone}
              isLoading={summary.isLoading}
            />
          </Section>

          <Section index={3}>
            <TodayTable schoolId={schoolId} rows={summary.data ?? []} today={today} isLoading={summary.isLoading} />
          </Section>
        </>
      )}
    </div>
  );
}
