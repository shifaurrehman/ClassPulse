"use client";

import { addDays, schoolToday } from "@classpulse/shared";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";

import { cn } from "cn";

import { ClassesReport } from "@/components/reports/classes-report";
import { OverviewReport } from "@/components/reports/overview-report";
import { StudentsReport } from "@/components/reports/students-report";
import { TeachersReport } from "@/components/reports/teachers-report";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useAttendanceRange,
  useClasses,
  useEnrollments,
  useMembers,
  useStudents,
  useTeacherAttendanceRange,
} from "@/lib/api";
import {
  classRows,
  dailyRows,
  studentRows,
  submissionRows,
  teacherRows,
} from "@/lib/reports";
import { useSchoolStore } from "@/lib/school-store";

type Preset = "7d" | "30d" | "month" | "custom";

function firstOfMonth(today: string): string {
  return `${today.slice(0, 7)}-01`;
}

export default function ReportsPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const active = useSchoolStore((s) => s.active);
  const role = active?.role;
  const timeZone = active?.timezone ?? "UTC";
  const today = schoolToday(timeZone);

  const [preset, setPreset] = useState<Preset>("7d");
  const [customFrom, setCustomFrom] = useState(addDays(today, -6));
  const [customTo, setCustomTo] = useState(today);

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

  // Reports are for principals and vice principals (F18). Nav already hides
  // the link for teachers; this guards direct URLs.
  const canView = role === "principal" || role === "vice_principal";

  const sessions = useAttendanceRange(schoolId, range.from, range.to);
  const teacherSessions = useTeacherAttendanceRange(schoolId, range.from, range.to);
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

  const daily = useMemo(() => dailyRows(sessions.data ?? []), [sessions.data]);
  const byClass = useMemo(() => classRows(sessions.data ?? []), [sessions.data]);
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
  const byTeacher = useMemo(
    () => teacherRows(teacherSessions.data ?? [], members.data ?? []),
    [teacherSessions.data, members.data],
  );
  const submissions = useMemo(
    () => submissionRows(sessions.data ?? [], activeClasses, range.from, range.to),
    [sessions.data, activeClasses, range.from, range.to],
  );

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
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Attendance trends, comparisons and exports for this School.
        </p>
      </div>

      {/* Range control: presets + custom */}
      <div className="flex flex-wrap items-end gap-2">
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
        <div className="flex items-end gap-2">
          <label className="space-y-1">
            <span className="block text-xs text-ink-muted">From</span>
            <Input
              type="date"
              className="w-40"
              max={today}
              value={preset === "custom" ? customFrom : range.from}
              onChange={(e) => {
                setCustomFrom(e.target.value || range.from);
                setPreset("custom");
              }}
            />
          </label>
          <label className="space-y-1">
            <span className="block text-xs text-ink-muted">To</span>
            <Input
              type="date"
              className="w-40"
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

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="classes">Classes</TabsTrigger>
          <TabsTrigger value="students">Students</TabsTrigger>
          <TabsTrigger value="teachers">Teachers</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <OverviewReport
            schoolName={active?.schoolName ?? "School"}
            fromIso={range.from}
            toIso={range.to}
            rows={daily}
            isLoading={sessions.isLoading}
          />
        </TabsContent>
        <TabsContent value="classes" className="mt-4">
          <ClassesReport
            schoolName={active?.schoolName ?? "School"}
            fromIso={range.from}
            toIso={range.to}
            rows={byClass}
            isLoading={sessions.isLoading}
          />
        </TabsContent>
        <TabsContent value="students" className="mt-4">
          <StudentsReport
            schoolName={active?.schoolName ?? "School"}
            fromIso={range.from}
            toIso={range.to}
            rows={byStudent}
            isLoading={sessions.isLoading || students.isLoading}
          />
        </TabsContent>
        <TabsContent value="teachers" className="mt-4">
          <TeachersReport
            schoolName={active?.schoolName ?? "School"}
            fromIso={range.from}
            toIso={range.to}
            timeZone={timeZone}
            teacherRows={byTeacher}
            submissionRows={submissions}
            isLoading={teacherSessions.isLoading}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
