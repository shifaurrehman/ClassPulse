"use client";

import type { AttendanceTrendPoint, ClassDaySummaryRow } from "@classpulse/shared";
import { addDays, humanDate, schoolToday, shortDate } from "@classpulse/shared";
import {
  CheckCheckIcon,
  Clock3Icon,
  GaugeIcon,
  GraduationCapIcon,
  UserCheckIcon,
  UserXIcon,
  UsersIcon,
} from "lucide-react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useMemo } from "react";

import { cn } from "cn";

import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { KpiRowSkeleton } from "@/components/dashboard/dashboard-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiTile, type KpiDelta } from "@/components/dashboard/kpi-tile";
import { MyClasses } from "@/components/dashboard/my-classes";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAttendanceTrend, useDaySummary, useMyTeacherAssignments, useTeacherAttendance } from "@/lib/api";

// recharts is ~400KB of chunks for one dashboard chart — stream it on
// demand, with the trend card's skeleton geometry shown meanwhile.
const AttendanceTrendChart = dynamic(
  () => import("@/components/dashboard/attendance-trend-chart").then((m) => m.AttendanceTrendChart),
  {
    ssr: false,
    loading: () => (
      <Skeleton className="h-[260px] w-full" role="status" aria-label="Loading attendance trend" />
    ),
  },
);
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

  // Arc-meter inputs (Recent Activity card): week coverage + pending count.
  const weekLogged = useMemo(
    () => (trend.data?.points ?? []).reduce((sum, p) => sum + p.submittedSessions, 0),
    [trend.data],
  );
  const weekExpected = (summary.data ?? []).length * 7;
  const pendingClasses = (summary.data ?? []).filter((r) => !r.is_submitted).length;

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
                  label="Students Present"
                  icon={UsersIcon}
                  value={totals.total > 0 ? totals.present : null}
                  delta={hasYesterday ? delta(totals.present, prevTotals.present, true) : null}
                  spark={(trend.data?.points ?? []).map((p) => p.present)}
                />
                <KpiTile
                  label="Students Absent"
                  icon={UserXIcon}
                  value={totals.total > 0 ? totals.absent : null}
                  delta={hasYesterday ? delta(totals.absent, prevTotals.absent, false) : null}
                  spark={(trend.data?.points ?? []).map((p) => p.absent)}
                />
                <KpiTile
                  label="Teachers Present"
                  icon={UserCheckIcon}
                  value={teachersPresent}
                  delta={null}
                  progress={
                    teacherRecords && teachersPresent !== null
                      ? Math.round((teachersPresent / teacherRecords.length) * 100)
                      : undefined
                  }
                  progressTone="brand"
                  sublabel={
                    teacherRecords && teachersPresent !== null
                      ? `${teachersPresent} of ${teacherRecords.length} teachers`
                      : null
                  }
                />
                <KpiTile
                  label="Teachers Absent"
                  icon={UserXIcon}
                  value={teachersAbsent}
                  delta={null}
                  progress={
                    teacherRecords && teachersAbsent !== null
                      ? Math.round((teachersAbsent / teacherRecords.length) * 100)
                      : undefined
                  }
                  progressTone="danger"
                  sublabel={
                    teacherRecords && teachersAbsent !== null
                      ? `${teachersAbsent} of ${teacherRecords.length} teachers`
                      : null
                  }
                />
              </div>
            )}
          </Section>

          <Section index={1}>
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="flex h-full flex-col lg:col-span-2">
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <div>
                    <CardTitle className="text-base">Last 7 days</CardTitle>
                    <CardDescription>
                      Daily attendance composition ({shortDate(weekAgo)} – {shortDate(today)}).
                    </CardDescription>
                  </div>
                  {/* Legend chips (moved out of the chart to save vertical space) */}
                  <div className="hidden items-center gap-3 text-xs font-medium text-ink-secondary sm:flex">
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden="true" className="size-2 rounded-xs bg-chart-5" />
                      Absent
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden="true" className="size-2 rounded-xs bg-chart-4" />
                      Late
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden="true" className="size-2 rounded-xs bg-chart-3" />
                      Present
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col pb-(--card-spacing)">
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
                todayRate={rate}
                weekLogged={weekLogged}
                weekExpected={weekExpected}
                pendingClasses={pendingClasses}
              />
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
