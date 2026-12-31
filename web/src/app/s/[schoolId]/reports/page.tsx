"use client";

import {
  addDays,
  classRows,
  classSessionLog,
  LOW_ATTENDANCE_THRESHOLD,
  rateOf,
  schoolToday,
  shortDate,
  studentRows,
  studentTimeline,
  teacherRows,
  teacherSubmissionRows,
} from "@classpulse/shared";
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { Suspense, useMemo, useState } from "react";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";

import { cn } from "cn";

import { ClassReport } from "@/components/reports/class-report";
import { ClassTable } from "@/components/reports/class-table";
import { ExportButtons } from "@/components/reports/report-toolbar";
import { ReportKpi } from "@/components/reports/report-kpi";
import { ReportTable, type ReportRow } from "@/components/reports/report-table";
import { StudentReport } from "@/components/reports/student-report";
import { TeacherReport, type TeacherClassRow } from "@/components/reports/teacher-report";
import { TeacherTable, type TeacherReportRow } from "@/components/reports/teacher-table";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useAssignments,
  useAttendanceRange,
  useClasses,
  useEnrollments,
  useMembers,
  useStudents,
  useTeacherAttendanceRange,
} from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";

type Preset = "7d" | "30d" | "month" | "custom";
/** Report categories (F18 restructure): class comparison, student-level,
 *  teacher attendance + submission discipline — each with a drill-down. */
type ReportTab = "classes" | "students" | "teachers";

function firstOfMonth(today: string): string {
  return `${today.slice(0, 7)}-01`;
}

function daysBetween(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00Z`);
  const to = new Date(`${toIso}T00:00:00Z`);
  return Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
}

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

function deltaBadge(deltaPp: number | null) {
  if (deltaPp === null) return undefined;
  return (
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
  );
}

function ReportsContent() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const active = useSchoolStore((s) => s.active);
  const role = active?.role;
  const timeZone = active?.timezone ?? "UTC";
  const today = schoolToday(timeZone);

  const [preset, setPreset] = useState<Preset>("7d");
  const [customFrom, setCustomFrom] = useState(addDays(today, -6));
  const [customTo, setCustomTo] = useState(today);
  const [tab, setTab] = useState<ReportTab>(
    (params.get("tab") as ReportTab | null) ?? "classes",
  );
  const [openClass, setOpenClass] = useState<string | null>(params.get("class"));
  const [openStudent, setOpenStudent] = useState<string | null>(params.get("student"));
  const [openTeacher, setOpenTeacher] = useState<string | null>(params.get("teacher"));

  /** Keep the URL shareable: tab + drill-down target as query params
   *  (precedent: attendance's ?date= / ?session=). State stays the source
   *  of truth; the URL is write-only after mount. */
  const syncUrl = (next: {
    tab?: ReportTab;
    classId?: string | null;
    studentId?: string | null;
    teacherId?: string | null;
  }) => {
    const q = new URLSearchParams();
    const t = next.tab ?? tab;
    if (t !== "classes") q.set("tab", t);
    const c = next.classId !== undefined ? next.classId : openClass;
    const st = next.studentId !== undefined ? next.studentId : openStudent;
    const te = next.teacherId !== undefined ? next.teacherId : openTeacher;
    if (c) q.set("class", c);
    if (st) q.set("student", st);
    if (te) q.set("teacher", te);
    router.replace(q.size > 0 ? `${pathname}?${q.toString()}` : pathname, { scroll: false });
  };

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
  const assignments = useAssignments(schoolId);

  const activeClasses = useMemo(
    () => (classes.data ?? []).filter((c) => c.archived_at === null),
    [classes.data],
  );
  const classNames = useMemo(
    () => new Map(activeClasses.map((c) => [c.id, c.name])),
    [activeClasses],
  );
  const enrollmentLikes = useMemo(
    () =>
      (enrollments.data ?? []).map((e) => ({
        student_id: e.student_id,
        class_id: e.class_id,
        status: e.status ?? "active",
      })),
    [enrollments.data],
  );

  const byStudent = useMemo(
    () =>
      studentRows(
        sessions.data ?? [],
        (students.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name, inactive_at: s.inactive_at ?? null })),
        enrollmentLikes,
        classNames,
      ),
    [sessions.data, students.data, enrollmentLikes, classNames],
  );
  const prevStudentTotals = useMemo(() => {
    const rows = studentRows(prevSessions.data ?? [], [], [], new Map());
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

  // Class comparison + teacher submission discipline (F18).
  const byClass = useMemo(
    () =>
      classRows(
        sessions.data ?? [],
        activeClasses.map((c) => ({ id: c.id, name: c.name })),
        enrollmentLikes,
      ),
    [sessions.data, activeClasses, enrollmentLikes],
  );
  const submissions = useMemo(
    () =>
      teacherSubmissionRows(
        sessions.data ?? [],
        (assignments.data ?? []).map((a) => ({
          membership_id: a.membership_id,
          class_id: a.class_id,
          ended_at: a.ended_at ?? null,
        })),
        timeZone,
      ),
    [sessions.data, assignments.data, timeZone],
  );

  // Teachers tab: own attendance merged with submission discipline. Teachers
  // with assignments but no attendance records (or vice versa) still appear.
  const teacherReportRows = useMemo(() => {
    const nameById = new Map(
      (members.data ?? [])
        .filter((m) => m.profile)
        .map((m) => [m.id, m.profile?.display_name ?? m.profile?.email ?? "Teacher"]),
    );
    const ids = new Set<string>([...byTeacher.map((r) => r.membershipId), ...submissions.keys()]);
    return [...ids]
      .map<TeacherReportRow>((id) => {
        const att = byTeacher.find((r) => r.membershipId === id);
        const sub = submissions.get(id);
        return {
          id,
          name: att?.teacherName ?? nameById.get(id) ?? "Teacher",
          present: att?.present ?? 0,
          late: att?.late ?? 0,
          absent: att?.absent ?? 0,
          rate: att?.rate ?? null,
          lastRecorded: att?.lastRecorded ?? null,
          lowAttendance: att !== undefined && att.rate !== null && att.rate < LOW_ATTENDANCE_THRESHOLD,
          assignedClasses: sub?.assignedClasses ?? 0,
          submissions: sub?.submissions ?? 0,
          expected: sub?.expected ?? 0,
          onTimeRate: sub?.onTimeRate ?? null,
        };
      })
      .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
  }, [byTeacher, submissions, members.data]);

  // Normalized rows for the students table.
  const studentReportRows: ReportRow[] = useMemo(
    () =>
      byStudent.map((r) => ({
        id: r.studentId,
        name: r.studentName,
        group: r.className,
        present: r.present,
        late: r.late,
        absent: r.absent,
        rate: r.rate,
        lastRecorded: r.lastRecorded,
        lowAttendance: r.lowAttendance,
      })),
    [byStudent],
  );

  // Visible (filtered) rows per tab — exports ship exactly what is on screen.
  const [visibleStudentRows, setVisibleStudentRows] = useState<ReportRow[]>(studentReportRows);
  const [visibleTeacherRows, setVisibleTeacherRows] = useState<TeacherReportRow[]>(teacherReportRows);

  // KPI strip inputs, scoped to the active tab.
  const studentTotals = useMemo(
    () =>
      byStudent.reduce(
        (acc, r) => ({
          present: acc.present + r.present,
          late: acc.late + r.late,
          absent: acc.absent + r.absent,
        }),
        { present: 0, late: 0, absent: 0 },
      ),
    [byStudent],
  );
  const studentRecords = studentTotals.present + studentTotals.late + studentTotals.absent;
  const studentRate = rateOf(studentTotals);
  const prevStudentRate = rateOf(prevStudentTotals);
  const studentDeltaPp =
    studentRate !== null && prevStudentRate !== null
      ? Math.round((studentRate - prevStudentRate) * 1000) / 10
      : null;

  const teacherTotals = useMemo(
    () =>
      teacherReportRows.reduce(
        (acc, r) => ({
          present: acc.present + r.present,
          late: acc.late + r.late,
          absent: acc.absent + r.absent,
        }),
        { present: 0, late: 0, absent: 0 },
      ),
    [teacherReportRows],
  );
  const prevTeacherRate = rateOf(prevTeacherTotals);
  const teacherRate = rateOf(teacherTotals);
  const teacherDeltaPp =
    teacherRate !== null && prevTeacherRate !== null
      ? Math.round((teacherRate - prevTeacherRate) * 1000) / 10
      : null;

  const flaggedStudents = byStudent.filter((r) => r.lowAttendance).length;
  const perfectStudents = byStudent.filter((r) => r.rate !== null && r.absent === 0).length;
  const sessionsSubmitted = byClass.reduce((acc, r) => acc + r.sessionsHeld, 0);
  const totalSubmissions = teacherReportRows.reduce((acc, r) => acc + r.submissions, 0);
  const totalExpected = teacherReportRows.reduce((acc, r) => acc + r.expected, 0);
  const totalOnTime = teacherReportRows.reduce((acc, r) => acc + (r.onTimeRate !== null ? Math.round(r.onTimeRate * r.submissions) : 0), 0);

  // Drill-down derivations.
  const openClassRow = openClass ? byClass.find((c) => c.classId === openClass) : undefined;
  const openClassStudents = useMemo(() => {
    if (!openClass) return [];
    return studentRows(
      (sessions.data ?? []).filter((s) => s.class_id === openClass),
      (students.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name, inactive_at: s.inactive_at ?? null })),
      enrollmentLikes,
      classNames,
    ).map<ReportRow>((r) => ({
      id: r.studentId,
      name: r.studentName,
      group: r.className,
      present: r.present,
      late: r.late,
      absent: r.absent,
      rate: r.rate,
      lastRecorded: r.lastRecorded,
      lowAttendance: r.lowAttendance,
    }));
  }, [openClass, sessions.data, students.data, enrollmentLikes, classNames]);
  const openClassLog = useMemo(
    () => (openClass ? classSessionLog(sessions.data ?? [], openClass, timeZone) : []),
    [openClass, sessions.data, timeZone],
  );

  const openStudentRow = openStudent ? byStudent.find((s) => s.studentId === openStudent) : undefined;
  const openStudentTimeline = useMemo(
    () => (openStudent ? studentTimeline(sessions.data ?? [], openStudent, classNames) : []),
    [openStudent, sessions.data, classNames],
  );

  const openTeacherRow = openTeacher ? teacherReportRows.find((t) => t.id === openTeacher) : undefined;
  const openTeacherClasses = useMemo<TeacherClassRow[]>(() => {
    if (!openTeacher) return [];
    const rows = (assignments.data ?? [])
      .filter((a) => a.membership_id === openTeacher && (a.ended_at ?? null) === null)
      .map((a) => {
        const classRow = byClass.find((c) => c.classId === a.class_id);
        const log = classSessionLog(sessions.data ?? [], a.class_id, timeZone);
        return {
          classId: a.class_id,
          className: classNames.get(a.class_id) ?? "—",
          sessionsHeld: classRow?.sessionsHeld ?? log.length,
          onTime: log.filter((s) => s.onTime).length,
          rate: classRow?.rate ?? null,
        };
      });
    return rows.sort((a, b) => a.className.localeCompare(b.className));
  }, [openTeacher, assignments.data, byClass, sessions.data, timeZone, classNames]);
  const openTeacherTimeline = useMemo(() => {
    if (!openTeacher) return [];
    const entries: Array<{ date: string; status: string }> = [];
    for (const s of teacherSessions.data ?? []) {
      for (const r of s.teacher_attendance_records ?? []) {
        if (r.membership_id === openTeacher) entries.push({ date: s.session_date, status: r.status });
      }
    }
    return entries.sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [openTeacher, teacherSessions.data]);

  // Export payloads per tab (visible rows only).
  const studentExportHeaders = ["Date recorded", "Student", "Class", "Present", "Late", "Absent", "Attendance rate"];
  const studentExportRows = visibleStudentRows.map((r) => [
    r.lastRecorded ?? "—",
    r.name,
    r.group ?? "—",
    r.present,
    r.late,
    r.absent,
    pct(r.rate),
  ]);
  const classExportHeaders = ["Class", "Roster", "Sessions", "Present", "Late", "Absent", "Attendance rate", "Flagged"];
  const classExportRows = byClass.map((r) => [
    r.className,
    r.rosterSize,
    r.sessionsHeld,
    r.present,
    r.late,
    r.absent,
    pct(r.rate),
    r.flaggedStudents,
  ]);
  const teacherExportHeaders = ["Teacher", "Present", "Late", "Absent", "Attendance rate", "Classes", "Submissions", "Expected", "On-time"];
  const teacherExportRows = visibleTeacherRows.map((r) => [
    r.name,
    r.present,
    r.late,
    r.absent,
    pct(r.rate),
    r.assignedClasses,
    r.submissions,
    r.expected,
    pct(r.onTimeRate),
  ]);

  const studentsLoading = sessions.isLoading || students.isLoading;
  const teachersLoading = teacherSessions.isLoading || assignments.isLoading;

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

  const drilldownOpen = !!(openClassRow || openStudentRow || openTeacherRow);

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="text-sm text-muted-foreground">
            Class, student, and teacher reports for {active?.schoolName ?? "this School"} — with
            drill-downs and scoped exports.
          </p>
        </div>
        {/* Tab-scoped exports (hidden while a drill-down shows its own). */}
        {!drilldownOpen && (
          <ExportButtons
            reportName={
              tab === "students" ? "student-attendance" : tab === "teachers" ? "teacher-attendance" : "class-comparison"
            }
            reportTitle={
              tab === "students" ? "Student Attendance" : tab === "teachers" ? "Teacher Report" : "Class Comparison"
            }
            schoolName={active?.schoolName ?? "School"}
            fromIso={range.from}
            toIso={range.to}
            headers={
              tab === "students" ? studentExportHeaders : tab === "teachers" ? teacherExportHeaders : classExportHeaders
            }
            rows={tab === "students" ? studentExportRows : tab === "teachers" ? teacherExportRows : classExportRows}
            summary={
              tab === "students"
                ? [
                    { label: "Attendance", value: pct(studentRate) },
                    { label: "Records", value: String(studentRecords) },
                    { label: "Flagged", value: String(flaggedStudents) },
                  ]
                : tab === "teachers"
                  ? [
                      { label: "Attendance", value: pct(teacherRate) },
                      { label: "Submissions", value: `${totalSubmissions} / ${totalExpected}` },
                      { label: "On-time", value: pct(totalSubmissions > 0 ? totalOnTime / totalSubmissions : null) },
                    ]
                  : [
                      { label: "Attendance", value: pct(studentRate) },
                      { label: "Classes", value: String(activeClasses.length) },
                      { label: "Sessions", value: String(sessionsSubmitted) },
                    ]
            }
            pdfPrimary
          />
        )}
      </div>

      {/* Unified filter bar */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-card px-4 py-3">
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
          {/* flex-wrap + w-32: the From/To pair is rigid on phones otherwise
              (two w-36 date inputs + labels = 376px > a 358px track). */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-ink-muted">
              From
              <Input
                type="date"
                className="w-32 sm:w-36"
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
                className="w-32 sm:w-36"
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
        <span className="ml-auto text-xs tabular text-ink-muted">
          {shortDate(range.from)} – {shortDate(range.to)}
        </span>
      </div>

      {/* KPI strip, scoped to the active tab */}
      {tab === "classes" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ReportKpi
            label="School Attendance"
            badge={deltaBadge(studentDeltaPp)}
            value={pct(studentRate)}
            sub={`Students · ${shortDate(range.from)} – ${shortDate(range.to)}`}
          />
          <ReportKpi label="Active Classes" value={String(activeClasses.length)} sub="With and without sessions" />
          <ReportKpi
            label="Sessions Submitted"
            value={String(sessionsSubmitted)}
            sub="Across all classes in range"
          />
          <ReportKpi
            label={`Below ${Math.round(LOW_ATTENDANCE_THRESHOLD * 100)}% Threshold`}
            badge={
              flaggedStudents > 0 ? (
                <span className="rounded-full bg-status-pending-bg px-2 py-0.5 text-[11px] font-semibold text-status-pending-text">
                  Action needed
                </span>
              ) : undefined
            }
            value={String(flaggedStudents)}
            tone={flaggedStudents > 0 ? "warn" : "default"}
            sub="Students school-wide"
          />
        </div>
      )}
      {tab === "students" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ReportKpi
            label="Range Attendance"
            badge={deltaBadge(studentDeltaPp)}
            value={pct(studentRate)}
            sub={`Period: ${shortDate(range.from)} – ${shortDate(range.to)}, ${today.slice(0, 4)}`}
          />
          <ReportKpi
            label="Total Records"
            value={String(studentRecords)}
            sub={`Across ${activeClasses.length} active class${activeClasses.length === 1 ? "" : "es"}`}
          />
          <ReportKpi
            label={`Below ${Math.round(LOW_ATTENDANCE_THRESHOLD * 100)}% Threshold`}
            badge={
              flaggedStudents > 0 ? (
                <span className="rounded-full bg-status-pending-bg px-2 py-0.5 text-[11px] font-semibold text-status-pending-text">
                  Action needed
                </span>
              ) : undefined
            }
            value={String(flaggedStudents)}
            tone={flaggedStudents > 0 ? "warn" : "default"}
            sub="Sorted most at-risk first"
          />
          <ReportKpi label="100% Attendance" value={String(perfectStudents)} tone="good" sub="Zero absences in range" />
        </div>
      )}
      {tab === "teachers" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ReportKpi
            label="Teacher Attendance"
            badge={deltaBadge(teacherDeltaPp)}
            value={pct(teacherRate)}
            sub={`Period: ${shortDate(range.from)} – ${shortDate(range.to)}`}
          />
          <ReportKpi
            label="Teachers"
            value={String(teacherReportRows.length)}
            sub="With attendance or assignments"
          />
          <ReportKpi
            label="Class Submissions"
            value={`${totalSubmissions} / ${totalExpected}`}
            sub="Submitted vs expected sessions"
          />
          <ReportKpi
            label="On-time Submissions"
            value={pct(totalSubmissions > 0 ? totalOnTime / totalSubmissions : null)}
            tone={totalSubmissions > 0 && totalOnTime / totalSubmissions < 0.5 ? "warn" : "good"}
            sub="Same school day"
          />
        </div>
      )}

      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as ReportTab);
          setOpenClass(null);
          setOpenStudent(null);
          setOpenTeacher(null);
          syncUrl({ tab: value as ReportTab, classId: null, studentId: null, teacherId: null });
        }}
      >
        <TabsList>
          <TabsTrigger value="classes">Classes</TabsTrigger>
          <TabsTrigger value="students">Students</TabsTrigger>
          <TabsTrigger value="teachers">Teachers</TabsTrigger>
        </TabsList>

        <TabsContent value="classes" className="space-y-4">
          {openClassRow ? (
            <ClassReport
              classRow={openClassRow}
              students={openClassStudents}
              sessionLog={openClassLog}
              schoolName={active?.schoolName ?? "School"}
              fromIso={range.from}
              toIso={range.to}
              isLoading={studentsLoading}
              onBack={() => {
                setOpenClass(null);
                syncUrl({ classId: null });
              }}
              onStudentClick={(row) => {
                setTab("students");
                setOpenClass(null);
                setOpenStudent(row.id);
                syncUrl({ tab: "students", classId: null, studentId: row.id });
              }}
            />
          ) : (
            <ClassTable
              rows={byClass}
              isLoading={sessions.isLoading || classes.isLoading}
              onRowClick={(row) => {
                setOpenClass(row.classId);
                syncUrl({ classId: row.classId });
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="students" className="space-y-4">
          {openStudentRow ? (
            <StudentReport
              studentName={openStudentRow.studentName}
              className={openStudentRow.className}
              present={openStudentRow.present}
              late={openStudentRow.late}
              absent={openStudentRow.absent}
              rate={openStudentRow.rate}
              lowAttendance={openStudentRow.lowAttendance}
              timeline={openStudentTimeline}
              schoolName={active?.schoolName ?? "School"}
              fromIso={range.from}
              toIso={range.to}
              isLoading={studentsLoading}
              onBack={() => {
                setOpenStudent(null);
                syncUrl({ studentId: null });
              }}
            />
          ) : (
            <ReportTable
              entity="students"
              rows={studentReportRows}
              classes={activeClasses}
              isLoading={studentsLoading}
              onRowClick={(row) => {
                setOpenStudent(row.id);
                syncUrl({ studentId: row.id });
              }}
              onVisibleRowsChange={setVisibleStudentRows}
            />
          )}
        </TabsContent>

        <TabsContent value="teachers" className="space-y-4">
          {openTeacherRow ? (
            <TeacherReport
              teacher={openTeacherRow}
              classes={openTeacherClasses}
              ownTimeline={openTeacherTimeline}
              schoolName={active?.schoolName ?? "School"}
              fromIso={range.from}
              toIso={range.to}
              isLoading={teachersLoading}
              onBack={() => {
                setOpenTeacher(null);
                syncUrl({ teacherId: null });
              }}
            />
          ) : (
            <TeacherTable
              rows={teacherReportRows}
              isLoading={teachersLoading}
              onRowClick={(row) => {
                setOpenTeacher(row.id);
                syncUrl({ teacherId: row.id });
              }}
              onVisibleRowsChange={setVisibleTeacherRows}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <ReportsContent />
    </Suspense>
  );
}
