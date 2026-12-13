"use client";

import { addDays, shortDate, schoolToday } from "@classpulse/shared";
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";

import { cn } from "cn";

import { ExportButtons } from "@/components/reports/report-toolbar";
import { ReportKpi } from "@/components/reports/report-kpi";
import { ReportTable, type ReportRow } from "@/components/reports/report-table";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  useAttendanceRange,
  useClasses,
  useEnrollments,
  useMembers,
  useStudents,
  useTeacherAttendanceRange,
} from "@/lib/api";
import {
  LOW_ATTENDANCE_THRESHOLD,
  rateOf,
  studentRows,
  teacherRows,
} from "@/lib/reports";
import { useSchoolStore } from "@/lib/school-store";

type Preset = "7d" | "30d" | "month" | "custom";
type Entity = "students" | "teachers";

function firstOfMonth(today: string): string {
  return `${today.slice(0, 7)}-01`;
}

function daysBetween(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00Z`);
  const to = new Date(`${toIso}T00:00:00Z`);
  return Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
}

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

export default function ReportsPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const active = useSchoolStore((s) => s.active);
  const role = active?.role;
  const timeZone = active?.timezone ?? "UTC";
  const today = schoolToday(timeZone);

  const [preset, setPreset] = useState<Preset>("7d");
  const [customFrom, setCustomFrom] = useState(addDays(today, -6));
  const [customTo, setCustomTo] = useState(today);
  const [entity, setEntity] = useState<Entity>("students");

  const range = useMemo(() => {
    switch (preset) {
      case "7d":
        return { from: addDays(today, -6), to: today };
      case "30d":
        return { from: addDays(today, -29), to: today };
      case "month":
        return { from: firstOfMonth(today), to: today };
      default:
        return {
          from: customFrom <= customTo ? customFrom : customTo,
          to: customFrom <= customTo ? customTo : customFrom,
        };
    }
  }, [preset, today, customFrom, customTo]);

  // Previous equal-length period, for the Range Attendance delta.
  const previous = useMemo(() => {
    const len = daysBetween(range.from, range.to);
    return { from: addDays(range.from, -len), to: addDays(range.from, -1) };
  }, [range.from, range.to]);

  // Reports are for principals and vice principals (F18). Nav already hides
  // the link for teachers; this guards direct URLs.
  const canView = role === "principal" || role === "vice_principal";

  const sessions = useAttendanceRange(schoolId, range.from, range.to);
  const prevSessions = useAttendanceRange(schoolId, previous.from, previous.to);
  const teacherSessions = useTeacherAttendanceRange(schoolId, range.from, range.to);
  const prevTeacherSessions = useTeacherAttendanceRange(schoolId, previous.from, previous.to);
  const students = useStudents(schoolId);
  const enrollments = useEnrollments(schoolId);
  const classes = useClasses(schoolId, { activeOnly: false });
  const members = useMembers(schoolId);

  const activeClasses = useMemo(
    () => (classes.data ?? []).filter((c) => c.archived_at === null),
    [classes.data],
  );
  const classNames = useMemo(
    () => new Map(activeClasses.map((c) => [c.id, c.name])),
    [activeClasses],
  );

  const byStudent = useMemo(
    () =>
      studentRows(
        sessions.data ?? [],
        (students.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name, inactive_at: s.inactive_at ?? null })),
        (enrollments.data ?? []).map((e) => ({ student_id: e.student_id, class_id: e.class_id, status: e.status ?? "active" })),
        classNames,
      ),
    [sessions.data, students.data, enrollments.data, classNames],
  );
  const prevStudentTotals = useMemo(() => {
    const rows = studentRows(
      prevSessions.data ?? [],
      [],
      [],
      new Map(),
    );
    return rows.reduce(
      (acc, r) => ({
        present: acc.present + r.present,
        late: acc.late + r.late,
        absent: acc.absent + r.absent,
      }),
      { present: 0, late: 0, absent: 0 },
    );
  }, [prevSessions.data]);

  const byTeacher = useMemo(
    () => teacherRows(teacherSessions.data ?? [], members.data ?? []),
    [teacherSessions.data, members.data],
  );
  const prevTeacherTotals = useMemo(() => {
    const rows = teacherRows(prevTeacherSessions.data ?? [], []);
    return rows.reduce(
      (acc, r) => ({
        present: acc.present + r.present,
        late: acc.late + r.late,
        absent: acc.absent + r.absent,
      }),
      { present: 0, late: 0, absent: 0 },
    );
  }, [prevTeacherSessions.data]);

  // Normalized rows for the active entity.
  const rows: ReportRow[] = useMemo(
    () =>
      entity === "students"
        ? byStudent.map((r) => ({
            id: r.studentId,
            name: r.studentName,
            group: r.className,
            present: r.present,
            late: r.late,
            absent: r.absent,
            rate: r.rate,
            lastRecorded: r.lastRecorded,
            lowAttendance: r.lowAttendance,
          }))
        : byTeacher.map((r) => ({
            id: r.membershipId,
            name: r.teacherName,
            present: r.present,
            late: r.late,
            absent: r.absent,
            rate: r.rate,
            lastRecorded: r.lastRecorded,
            lowAttendance: r.rate !== null && r.rate < LOW_ATTENDANCE_THRESHOLD,
          })),
    [entity, byStudent, byTeacher],
  );

  // KPI strip inputs (active entity).
  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => ({
          present: acc.present + r.present,
          late: acc.late + r.late,
          absent: acc.absent + r.absent,
        }),
        { present: 0, late: 0, absent: 0 },
      ),
    [rows],
  );
  const records = totals.present + totals.late + totals.absent;
  const rangeRate = rateOf(totals);
  const prevTotals = entity === "students" ? prevStudentTotals : prevTeacherTotals;
  const prevRate = rateOf(prevTotals);
  const deltaPp =
    rangeRate !== null && prevRate !== null
      ? Math.round((rangeRate - prevRate) * 1000) / 10
      : null;
  const flagged = rows.filter((r) => r.lowAttendance).length;
  const perfect = rows.filter((r) => r.rate !== null && r.absent === 0).length;

  const isStudents = entity === "students";
  const exportHeaders = [
    "Date recorded",
    isStudents ? "Student" : "Teacher",
    ...(isStudents ? ["Class"] : []),
    "Present",
    "Late",
    "Absent",
    "Attendance rate",
  ];
  const exportRows = rows.map((r) => [
    r.lastRecorded ?? "—",
    r.name,
    ...(isStudents ? [r.group ?? "—"] : []),
    r.present,
    r.late,
    r.absent,
    pct(r.rate),
  ]);

  if (!canView) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="text-sm text-muted-foreground">Attendance trends and exports for this School.</p>
        </div>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">
              Reports are for principals and vice principals. Submit and view attendance from the
              Attendance tab instead.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page header with global exports */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Attendance Reports</h1>
          <p className="text-sm text-muted-foreground">
            Attendance trends, risk indicators, and exportable logs for{" "}
            {active?.schoolName ?? "this School"}.
          </p>
        </div>
        <ExportButtons
          reportName={isStudents ? "student-attendance" : "teacher-attendance"}
          reportTitle={isStudents ? "Student Attendance" : "Teacher Attendance"}
          schoolName={active?.schoolName ?? "School"}
          fromIso={range.from}
          toIso={range.to}
          headers={exportHeaders}
          rows={exportRows}
          pdfPrimary
        />
      </div>

      {/* Unified filter bar (surface card, mockup .filter-bar) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-line bg-subtle p-0.5">
            {(
              [
                ["7d", "Last 7 days"],
                ["30d", "Last 30 days"],
                ["month", "This month"],
              ] as Array<[Preset, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={preset === key}
                onClick={() => setPreset(key)}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                  preset === key ? "bg-brand-soft text-ink-primary" : "text-ink-muted hover:text-ink-primary",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-ink-muted">
              From
              <Input
                type="date"
                className="w-36"
                max={today}
                value={preset === "custom" ? customFrom : range.from}
                onChange={(e) => {
                  setCustomFrom(e.target.value || range.from);
                  setPreset("custom");
                }}
              />
            </label>
            <span aria-hidden="true" className="text-ink-muted">→</span>
            <label className="flex items-center gap-1.5 text-xs text-ink-muted">
              To
              <Input
                type="date"
                className="w-36"
                max={today}
                value={preset === "custom" ? customTo : range.to}
                onChange={(e) => {
                  setCustomTo(e.target.value || range.to);
                  setPreset("custom");
                }}
              />
            </label>
          </div>
        </div>

        {/* Entity switch */}
        <div className="ml-auto flex rounded-lg border border-line bg-subtle p-0.5">
          {(
            [
              ["students", "Students"],
              ["teachers", "Teachers"],
            ] as Array<[Entity, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={entity === key}
              onClick={() => setEntity(key)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                entity === key ? "bg-brand-soft text-ink-primary" : "text-ink-muted hover:text-ink-primary",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ReportKpi
          label="Range Attendance"
          badge={
            deltaPp !== null ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  deltaPp >= 0
                    ? "bg-status-present-bg text-status-present-text"
                    : "bg-status-absent-bg text-status-absent-text",
                )}
              >
                {deltaPp >= 0 ? (
                  <TrendingUpIcon aria-hidden="true" className="size-3" />
                ) : (
                  <TrendingDownIcon aria-hidden="true" className="size-3" />
                )}
                <span className="tabular">
                  {deltaPp >= 0 ? "+" : "−"}
                  {Math.abs(deltaPp)} pp
                </span>
              </span>
            ) : undefined
          }
          value={pct(rangeRate)}
          sub={`Period: ${shortDate(range.from)} – ${shortDate(range.to)}, ${today.slice(0, 4)}`}
        />
        <ReportKpi
          label="Total Records"
          value={String(records)}
          sub={
            isStudents
              ? `Across ${activeClasses.length} active class${activeClasses.length === 1 ? "" : "es"}`
              : `Across ${rows.length} teacher${rows.length === 1 ? "" : "s"}`
          }
        />
        <ReportKpi
          label={`Below ${Math.round(LOW_ATTENDANCE_THRESHOLD * 100)}% Threshold`}
          badge={
            flagged > 0 ? (
              <span className="rounded-full bg-status-pending-bg px-2 py-0.5 text-[11px] font-semibold text-status-pending-text">
                Action needed
              </span>
            ) : undefined
          }
          value={String(flagged)}
          tone={flagged > 0 ? "warn" : "default"}
          sub={isStudents ? "Sorted most at-risk first" : "Below the attendance threshold"}
        />
        <ReportKpi
          label="100% Attendance"
          value={String(perfect)}
          tone="good"
          sub="Zero absences in range"
        />
      </div>

      {/* Table */}
      <ReportTable
        entity={entity}
        rows={rows}
        classes={activeClasses}
        isLoading={
          isStudents
            ? sessions.isLoading || students.isLoading
            : teacherSessions.isLoading
        }
      />
    </div>
  );
}
