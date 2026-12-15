import { useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Pressable, Text, View } from "react-native";

import {
  addDays,
  buildCsvText,
  LOW_ATTENDANCE_THRESHOLD,
  parseClassPulseError,
  rateOf,
  schoolToday,
  studentRows,
  teacherRows,
} from "@classpulse/shared";

import {
  Card,
  Heading,
  LoadingState,
  Notice,
  PrimaryButton,
  Screen,
  SectionTitle,
  TextField,
} from "@/components/ui";
import {
  useAttendanceRange,
  useClasses,
  useEnrollments,
  useMembers,
  useStudents,
  useTeacherAttendanceRange,
} from "@/lib/api";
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

/** Reports (F18) on mobile (AD-25 parity): principal + vice principal view
 *  the same read-model as web — per-entity rates with the low-attendance
 *  flag, preset + custom ranges, previous-period delta — and export the
 *  current table as CSV via the OS share sheet (PDF stays web-only — AD-25). */
export default function ReportsScreen() {
  const { schoolId } = useLocalSearchParams<{ schoolId: string }>();
  const active = useSchoolStore((state) => state.active);
  const role = active?.role;
  const today = schoolToday(active?.timezone ?? "UTC");

  const [preset, setPreset] = useState<Preset>("7d");
  const [customFrom, setCustomFrom] = useState(addDays(today, -6));
  const [customTo, setCustomTo] = useState(today);
  const [entity, setEntity] = useState<Entity>("students");
  const [shareError, setShareError] = useState<string | null>(null);
  const [sharingCsv, setSharingCsv] = useState(false);

  // Reports are for principals and vice principals (F18); the Management
  // card on the Dashboard is the only entry point. This guards deep links.
  const canView = role === "principal" || role === "vice_principal";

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

  // Previous equal-length period, for the range-attendance delta.
  const previous = useMemo(() => {
    const len = daysBetween(range.from, range.to);
    return { from: addDays(range.from, -len), to: addDays(range.from, -1) };
  }, [range.from, range.to]);

  const sessions = useAttendanceRange(schoolId, range.from, range.to);
  const prevSessions = useAttendanceRange(schoolId, previous.from, previous.to);
  const teacherSessions = useTeacherAttendanceRange(schoolId, range.from, range.to);
  const prevTeacherSessions = useTeacherAttendanceRange(
    schoolId,
    previous.from,
    previous.to,
  );
  const students = useStudents(schoolId);
  const enrollments = useEnrollments(schoolId);
  const classes = useClasses(schoolId);
  const members = useMembers(schoolId);

  const activeClasses = useMemo(
    () => (classes.data ?? []).filter((classItem) => classItem.archived_at === null),
    [classes.data],
  );
  const classNames = useMemo(
    () => new Map(activeClasses.map((classItem) => [classItem.id, classItem.name])),
    [activeClasses],
  );

  const byStudent = useMemo(
    () =>
      studentRows(
        sessions.data ?? [],
        (students.data ?? []).map((student) => ({
          id: student.id,
          full_name: student.full_name,
          inactive_at: student.inactive_at ?? null,
        })),
        (enrollments.data ?? []).map((enrollment) => ({
          student_id: enrollment.student_id,
          class_id: enrollment.class_id,
          status: enrollment.status ?? "active",
        })),
        classNames,
      ),
    [sessions.data, students.data, enrollments.data, classNames],
  );

  const byTeacher = useMemo(
    () => teacherRows(teacherSessions.data ?? [], members.data ?? []),
    [teacherSessions.data, members.data],
  );

  const rows = useMemo(
    () =>
      entity === "students"
        ? byStudent.map((row) => ({
            id: row.studentId,
            name: row.studentName,
            group: row.className,
            present: row.present,
            late: row.late,
            absent: row.absent,
            rate: row.rate,
            lastRecorded: row.lastRecorded,
            lowAttendance: row.lowAttendance,
          }))
        : byTeacher.map((row) => ({
            id: row.membershipId,
            name: row.teacherName,
            group: null,
            present: row.present,
            late: row.late,
            absent: row.absent,
            rate: row.rate,
            lastRecorded: row.lastRecorded,
            lowAttendance: row.rate !== null && row.rate < LOW_ATTENDANCE_THRESHOLD,
          })),
    [entity, byStudent, byTeacher],
  );

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, row) => ({
          present: acc.present + row.present,
          late: acc.late + row.late,
          absent: acc.absent + row.absent,
        }),
        { present: 0, late: 0, absent: 0 },
      ),
    [rows],
  );
  const records = totals.present + totals.late + totals.absent;
  const rangeRate = rateOf(totals);

  const prevTotals = useMemo(() => {
    const prevRows =
      entity === "students"
        ? studentRows(prevSessions.data ?? [], [], [], new Map())
        : teacherRows(prevTeacherSessions.data ?? [], []);
    return prevRows.reduce(
      (acc, row) => ({
        present: acc.present + row.present,
        late: acc.late + row.late,
        absent: acc.absent + row.absent,
      }),
      { present: 0, late: 0, absent: 0 },
    );
  }, [entity, prevSessions.data, prevTeacherSessions.data]);
  const prevRate = rateOf(prevTotals);
  const deltaPp =
    rangeRate !== null && prevRate !== null
      ? Math.round((rangeRate - prevRate) * 1000) / 10
      : null;

  const flagged = rows.filter((row) => row.lowAttendance).length;

  const exportHeaders = useMemo(
    () => [
      "Date recorded",
      entity === "students" ? "Student" : "Teacher",
      ...(entity === "students" ? ["Class"] : []),
      "Present",
      "Late",
      "Absent",
      "Attendance rate",
    ],
    [entity],
  );
  const exportRows = useMemo(
    () =>
      rows.map((row) => [
        row.lastRecorded ?? "—",
        row.name,
        ...(entity === "students" ? [row.group ?? "—"] : []),
        row.present,
        row.late,
        row.absent,
        pct(row.rate),
      ]),
    [rows, entity],
  );

  const shareCsv = async () => {
    setShareError(null);
    setSharingCsv(true);
    try {
      const csv = buildCsvText(exportHeaders, exportRows);
      const filename = `classpulse-${
        entity === "students" ? "student-attendance" : "teacher-attendance"
      }-${range.from}-to-${range.to}.csv`;
      const file = new File(Paths.cache, filename);
      // BOM so Excel opens UTF-8 content correctly (web parity).
      await file.write(`﻿${csv}`);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: "text/csv",
          dialogTitle: "Share attendance report",
        });
      } else {
        setShareError("Sharing is not available on this device.");
      }
    } catch (error) {
      setShareError(error instanceof Error ? error.message : "Could not export the CSV.");
    } finally {
      setSharingCsv(false);
    }
  };

  if (!canView) {
    return (
      <Screen>
        <Heading title="Reports" description="Attendance trends and exports for this School." />
        <Card>
          <Text className="text-sm text-slate-600 dark:text-slate-400">
            Reports are for principals and vice principals. Submit and view attendance from the
            Attendance tab instead.
          </Text>
        </Card>
      </Screen>
    );
  }

  const loading =
    sessions.isLoading ||
    teacherSessions.isLoading ||
    students.isLoading ||
    enrollments.isLoading ||
    classes.isLoading ||
    members.isLoading;

  return (
    <Screen>
      <Heading
        title="Attendance Reports"
        description={`${active?.schoolName ?? "This School"} · ${range.from} to ${range.to}`}
      />

      {shareError ? <Notice>{shareError}</Notice> : null}

      <View className="flex-row gap-2">
        {(["students", "teachers"] as const).map((value) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={`Show ${value} report`}
            onPress={() => setEntity(value)}
            className={`rounded-lg border px-3 py-1.5 ${
              entity === value
                ? "border-brand bg-brand-soft"
                : "border-slate-200 dark:border-slate-700"
            }`}
          >
            <Text
              className={`text-xs font-medium ${
                entity === value
                  ? "text-brand-700 dark:text-brand-400"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              {value === "students" ? "Students" : "Teachers"}
            </Text>
          </Pressable>
        ))}
      </View>

      <View className="flex-row flex-wrap gap-2">
        {(["7d", "30d", "month", "custom"] as const).map((value) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={`Range ${value}`}
            onPress={() => setPreset(value)}
            className={`rounded-lg border px-3 py-1.5 ${
              preset === value
                ? "border-brand bg-brand-soft"
                : "border-slate-200 dark:border-slate-700"
            }`}
          >
            <Text
              className={`text-xs font-medium ${
                preset === value
                  ? "text-brand-700 dark:text-brand-400"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              {value === "7d"
                ? "7 days"
                : value === "30d"
                  ? "30 days"
                  : value === "month"
                    ? "This month"
                    : "Custom"}
            </Text>
          </Pressable>
        ))}
      </View>

      {preset === "custom" ? (
        <View className="flex-row gap-2">
          <View className="flex-1">
            <TextField
              label="From (YYYY-MM-DD)"
              value={customFrom}
              onChangeText={setCustomFrom}
              placeholder={today}
              error={/^\d{4}-\d{2}-\d{2}$/.test(customFrom) ? undefined : "Use YYYY-MM-DD"}
            />
          </View>
          <View className="flex-1">
            <TextField
              label="To (YYYY-MM-DD)"
              value={customTo}
              onChangeText={setCustomTo}
              placeholder={today}
              error={/^\d{4}-\d{2}-\d{2}$/.test(customTo) ? undefined : "Use YYYY-MM-DD"}
            />
          </View>
        </View>
      ) : null}

      {loading ? <LoadingState label="Building report…" /> : null}
      {sessions.error ? (
        <Notice>{parseClassPulseError(sessions.error).message}</Notice>
      ) : null}

      <View className="flex-row gap-3">
        <Card className="flex-1">
          <Text className="text-sm text-slate-600 dark:text-slate-400">Attendance</Text>
          <Text className="tabular-nums text-2xl font-bold text-slate-950 dark:text-slate-50">
            {pct(rangeRate)}
          </Text>
          {deltaPp !== null ? (
            <Text className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
              {deltaPp > 0 ? "+" : ""}
              {Math.round(deltaPp * 10) / 10} pp vs previous
            </Text>
          ) : null}
        </Card>
        <Card className="flex-1">
          <Text className="text-sm text-slate-600 dark:text-slate-400">Records</Text>
          <Text className="tabular-nums text-2xl font-bold text-slate-950 dark:text-slate-50">
            {records}
          </Text>
          <Text className="text-xs text-slate-500 dark:text-slate-400">
            {totals.present} P · {totals.late} L · {totals.absent} A
          </Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-sm text-slate-600 dark:text-slate-400">Flagged</Text>
          <Text className="tabular-nums text-2xl font-bold text-status-pending-text dark:text-status-pending-dark-text">
            {flagged}
          </Text>
          <Text className="text-xs text-slate-500 dark:text-slate-400">Below 90%</Text>
        </Card>
      </View>

      <Card>
        <SectionTitle>
          {entity === "students" ? "Student report" : "Teacher report"} · last recorded
        </SectionTitle>
        {!loading && rows.length === 0 ? (
          <Text className="text-sm text-slate-600 dark:text-slate-400">
            No attendance records in this period.
          </Text>
        ) : null}
        {rows.map((row) => (
          <View
            key={row.id}
            className="flex-row items-center justify-between gap-3 border-t border-slate-100 py-2.5 dark:border-slate-800"
          >
            <View className="flex-1">
              <Text className="font-medium text-slate-900 dark:text-slate-100">{row.name}</Text>
              {entity === "students" ? (
                <Text className="text-xs text-slate-500 dark:text-slate-400">{row.group ?? "—"}</Text>
              ) : null}
            </View>
            <Text className="tabular-nums text-xs text-slate-600 dark:text-slate-400">
              {row.present} P · {row.late} L · {row.absent} A
            </Text>
            {row.lowAttendance ? (
              <Text className="rounded-md bg-status-pending-bg px-2 py-1 text-xs font-semibold text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text">
                {pct(row.rate)}
              </Text>
            ) : (
              <Text className="tabular-nums rounded-md bg-status-present-bg px-2 py-1 text-xs font-semibold text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text">
                {pct(row.rate)}
              </Text>
            )}
          </View>
        ))}
      </Card>

      <PrimaryButton
        label={sharingCsv ? "Preparing CSV…" : "Export CSV"}
        onPress={shareCsv}
        loading={sharingCsv}
        disabled={sharingCsv || loading}
      />
      <Text className="text-center text-xs text-slate-500 dark:text-slate-400">
        Exports the current report through the share sheet. PDF export stays on the web (AD-25).
      </Text>
    </Screen>
  );
}