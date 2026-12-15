import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

import {
  addDays,
  classRows,
  LOW_ATTENDANCE_THRESHOLD,
  mobileRoutes,
  parseClassPulseError,
  rateOf,
  schoolToday,
  studentRows,
  teacherRows,
  teacherSubmissionRows,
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
  useAssignments,
  useAttendanceRange,
  useClasses,
  useEnrollments,
  useMembers,
  useStudents,
  useTeacherAttendanceRange,
} from "@/lib/api";
import { shareReportCsv } from "@/lib/share-csv";
import { useSchoolStore } from "@/lib/school-store";

type Preset = "7d" | "30d" | "month" | "custom";
/** Report categories (AD-26): class comparison, student-level, teacher
 *  attendance + submission discipline — each drills into a stack screen. */
type Category = "classes" | "students" | "teachers";

function firstOfMonth(today: string): string {
  return `${today.slice(0, 7)}-01`;
}

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

function Segment({
  label,
  active,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`rounded-lg border px-3 py-1.5 ${
        active ? "border-brand bg-brand-soft" : "border-slate-200 dark:border-slate-700"
      }`}
    >
      <Text
        className={`text-xs font-medium ${
          active ? "text-brand-700 dark:text-brand-400" : "text-slate-700 dark:text-slate-300"
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function RateChip({ rate, flagged }: { rate: number | null; flagged: boolean }) {
  return (
    <Text
      className={`tabular-nums rounded-md px-2 py-1 text-xs font-semibold ${
        flagged
          ? "bg-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text"
          : "bg-status-present-bg text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text"
      }`}
    >
      {pct(rate)}
    </Text>
  );
}

/** Reports hub (F18/AD-26 on mobile): three report categories over the same
 *  cached range reads as web. Each row drills into a stack screen carrying
 *  the selected window; CSV share is scoped to the visible category (PDF
 *  stays web-only — AD-25). Principal + vice principal only. */
export default function ReportsScreen() {
  const { schoolId } = useLocalSearchParams<{ schoolId: string }>();
  const router = useRouter();
  const active = useSchoolStore((state) => state.active);
  const role = active?.role;
  const timeZone = active?.timezone ?? "UTC";
  const today = schoolToday(timeZone);

  const [preset, setPreset] = useState<Preset>("7d");
  const [customFrom, setCustomFrom] = useState(addDays(today, -6));
  const [customTo, setCustomTo] = useState(today);
  const [category, setCategory] = useState<Category>("classes");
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

  const sessions = useAttendanceRange(schoolId, range.from, range.to);
  const teacherSessions = useTeacherAttendanceRange(schoolId, range.from, range.to);
  const students = useStudents(schoolId);
  const enrollments = useEnrollments(schoolId);
  const classes = useClasses(schoolId);
  const members = useMembers(schoolId);
  const assignments = useAssignments(schoolId);

  const activeClasses = useMemo(
    () => (classes.data ?? []).filter((classItem) => classItem.archived_at === null),
    [classes.data],
  );
  const classNames = useMemo(
    () => new Map(activeClasses.map((classItem) => [classItem.id, classItem.name])),
    [activeClasses],
  );
  const enrollmentLikes = useMemo(
    () =>
      (enrollments.data ?? []).map((enrollment) => ({
        student_id: enrollment.student_id,
        class_id: enrollment.class_id,
        status: enrollment.status ?? "active",
      })),
    [enrollments.data],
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
        enrollmentLikes,
        classNames,
      ),
    [sessions.data, students.data, enrollmentLikes, classNames],
  );

  const byTeacher = useMemo(
    () => teacherRows(teacherSessions.data ?? [], members.data ?? []),
    [teacherSessions.data, members.data],
  );

  // Class comparison + teacher submission discipline (AD-26, shared with web).
  const byClass = useMemo(
    () =>
      classRows(
        sessions.data ?? [],
        activeClasses.map((classItem) => ({ id: classItem.id, name: classItem.name })),
        enrollmentLikes,
      ),
    [sessions.data, activeClasses, enrollmentLikes],
  );
  const submissions = useMemo(
    () =>
      teacherSubmissionRows(
        sessions.data ?? [],
        (assignments.data ?? []).map((assignment) => ({
          membership_id: assignment.membership_id,
          class_id: assignment.class_id,
          ended_at: assignment.ended_at ?? null,
        })),
        timeZone,
      ),
    [sessions.data, assignments.data, timeZone],
  );

  // Teachers category: own attendance merged with submission discipline.
  const teacherRowsMerged = useMemo(() => {
    const nameById = new Map(
      (members.data ?? [])
        .filter((member) => member.profile)
        .map((member) => [
          member.id,
          member.profile?.display_name ?? member.profile?.email ?? "Teacher",
        ]),
    );
    const ids = new Set<string>([...byTeacher.map((row) => row.membershipId), ...submissions.keys()]);
    return [...ids]
      .map((id) => {
        const att = byTeacher.find((row) => row.membershipId === id);
        const sub = submissions.get(id);
        return {
          id,
          name: att?.teacherName ?? nameById.get(id) ?? "Teacher",
          present: att?.present ?? 0,
          late: att?.late ?? 0,
          absent: att?.absent ?? 0,
          rate: att?.rate ?? null,
          assignedClasses: sub?.assignedClasses ?? 0,
          submissions: sub?.submissions ?? 0,
          expected: sub?.expected ?? 0,
          onTimeRate: sub?.onTimeRate ?? null,
        };
      })
      .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1));
  }, [byTeacher, submissions, members.data]);

  // KPI row, scoped to the active category.
  const totals = useMemo(() => {
    const rows =
      category === "students" ? byStudent : category === "teachers" ? teacherRowsMerged : byClass;
    return rows.reduce(
      (acc, row) => ({
        present: acc.present + row.present,
        late: acc.late + row.late,
        absent: acc.absent + row.absent,
      }),
      { present: 0, late: 0, absent: 0 },
    );
  }, [category, byStudent, teacherRowsMerged, byClass]);
  const records = totals.present + totals.late + totals.absent;
  const rangeRate = rateOf(totals);
  const flagged =
    category === "students"
      ? byStudent.filter((row) => row.lowAttendance).length
      : category === "teachers"
        ? teacherRowsMerged.filter((row) => row.rate !== null && row.rate < LOW_ATTENDANCE_THRESHOLD)
            .length
        : byClass.reduce((acc, row) => acc + row.flaggedStudents, 0);

  // CSV scoped to the visible category.
  const exportPayload = useMemo(() => {
    if (category === "students") {
      return {
        name: "student-attendance",
        headers: ["Date recorded", "Student", "Class", "Present", "Late", "Absent", "Attendance rate"],
        rows: byStudent.map((row) => [
          row.lastRecorded ?? "—",
          row.studentName,
          row.className,
          row.present,
          row.late,
          row.absent,
          pct(row.rate),
        ]),
      };
    }
    if (category === "teachers") {
      return {
        name: "teacher-attendance",
        headers: ["Teacher", "Present", "Late", "Absent", "Attendance rate", "Classes", "Submissions", "Expected", "On-time"],
        rows: teacherRowsMerged.map((row) => [
          row.name,
          row.present,
          row.late,
          row.absent,
          pct(row.rate),
          row.assignedClasses,
          row.submissions,
          row.expected,
          pct(row.onTimeRate),
        ]),
      };
    }
    return {
      name: "class-comparison",
      headers: ["Class", "Roster", "Sessions", "Present", "Late", "Absent", "Attendance rate", "Flagged"],
      rows: byClass.map((row) => [
        row.className,
        row.rosterSize,
        row.sessionsHeld,
        row.present,
        row.late,
        row.absent,
        pct(row.rate),
        row.flaggedStudents,
      ]),
    };
  }, [category, byStudent, teacherRowsMerged, byClass]);

  const shareCsv = async () => {
    setShareError(null);
    setSharingCsv(true);
    try {
      await shareReportCsv(exportPayload.name, range.from, range.to, exportPayload.headers, exportPayload.rows);
    } catch (error) {
      setShareError(error instanceof Error ? error.message : "Could not export the CSV.");
    } finally {
      setSharingCsv(false);
    }
  };

  if (!canView) {
    return (
      <Screen edges={{ top: false }}>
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
    members.isLoading ||
    assignments.isLoading;

  return (
    <Screen edges={{ top: false }}>
      <Heading
        title="Reports"
        description={`${active?.schoolName ?? "This School"} · ${range.from} to ${range.to}`}
      />

      {shareError ? <Notice>{shareError}</Notice> : null}

      {/* Category segments (AD-26) */}
      <View className="flex-row flex-wrap gap-2">
        {(["classes", "students", "teachers"] as const).map((value) => (
          <Segment
            key={value}
            label={value === "classes" ? "Classes" : value === "students" ? "Students" : "Teachers"}
            active={category === value}
            onPress={() => setCategory(value)}
            accessibilityLabel={`Show ${value} report`}
          />
        ))}
      </View>

      {/* Range presets */}
      <View className="flex-row flex-wrap gap-2">
        {(["7d", "30d", "month", "custom"] as const).map((value) => (
          <Segment
            key={value}
            label={
              value === "7d" ? "7 days" : value === "30d" ? "30 days" : value === "month" ? "This month" : "Custom"
            }
            active={preset === value}
            onPress={() => setPreset(value)}
            accessibilityLabel={`Range ${value}`}
          />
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

      {/* KPI row, scoped to the category */}
      <View className="flex-row gap-3">
        <Card className="flex-1">
          <Text className="text-sm text-slate-600 dark:text-slate-400">Attendance</Text>
          <Text className="tabular-nums text-2xl font-bold text-slate-950 dark:text-slate-50">
            {pct(rangeRate)}
          </Text>
          <Text className="text-xs text-slate-500 dark:text-slate-400">
            {totals.present} P · {totals.late} L · {totals.absent} A
          </Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-sm text-slate-600 dark:text-slate-400">Records</Text>
          <Text className="tabular-nums text-2xl font-bold text-slate-950 dark:text-slate-50">
            {records}
          </Text>
          <Text className="text-xs text-slate-500 dark:text-slate-400">
            {category === "classes"
              ? `${activeClasses.length} classes`
              : category === "students"
                ? `${byStudent.length} students`
                : `${teacherRowsMerged.length} teachers`}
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

      {/* Category list — rows drill into stack screens */}
      <Card>
        <SectionTitle>
          {category === "classes"
            ? "Class comparison"
            : category === "students"
              ? "Student report"
              : "Teacher report"}
        </SectionTitle>
        <Text className="text-xs text-slate-500 dark:text-slate-400">
          Tap a row for the full report.
        </Text>

        {!loading && category === "classes" && byClass.length === 0 ? (
          <Text className="text-sm text-slate-600 dark:text-slate-400">No active classes yet.</Text>
        ) : null}
        {!loading && category === "students" && byStudent.length === 0 ? (
          <Text className="text-sm text-slate-600 dark:text-slate-400">
            No attendance records in this period.
          </Text>
        ) : null}
        {!loading && category === "teachers" && teacherRowsMerged.length === 0 ? (
          <Text className="text-sm text-slate-600 dark:text-slate-400">
            No teacher attendance or assignments recorded in this range.
          </Text>
        ) : null}

        {category === "classes" &&
          byClass.map((row) => (
            <Pressable
              key={row.classId}
              accessibilityRole="button"
              accessibilityLabel={`Open ${row.className} report`}
              onPress={() =>
                router.push(mobileRoutes.reportClass(schoolId, row.classId, range.from, range.to))
              }
              className="flex-row items-center justify-between gap-3 border-t border-slate-100 py-2.5 dark:border-slate-800"
            >
              <View className="flex-1">
                <Text className="font-medium text-slate-900 dark:text-slate-100">{row.className}</Text>
                <Text className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  {row.rosterSize} students · {row.sessionsHeld} sessions
                  {row.flaggedStudents > 0 ? ` · ${row.flaggedStudents} flagged` : ""}
                </Text>
              </View>
              <RateChip rate={row.rate} flagged={row.rate === null || row.rate < LOW_ATTENDANCE_THRESHOLD} />
            </Pressable>
          ))}

        {category === "students" &&
          byStudent.map((row) => (
            <Pressable
              key={row.studentId}
              accessibilityRole="button"
              accessibilityLabel={`Open ${row.studentName} report`}
              onPress={() =>
                router.push(
                  mobileRoutes.reportStudent(schoolId, row.studentId, range.from, range.to),
                )
              }
              className="flex-row items-center justify-between gap-3 border-t border-slate-100 py-2.5 dark:border-slate-800"
            >
              <View className="flex-1">
                <Text className="font-medium text-slate-900 dark:text-slate-100">{row.studentName}</Text>
                <Text className="text-xs text-slate-500 dark:text-slate-400">{row.className}</Text>
              </View>
              <Text className="tabular-nums text-xs text-slate-600 dark:text-slate-400">
                {row.present} P · {row.late} L · {row.absent} A
              </Text>
              <RateChip rate={row.rate} flagged={row.lowAttendance} />
            </Pressable>
          ))}

        {category === "teachers" &&
          teacherRowsMerged.map((row) => (
            <Pressable
              key={row.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${row.name} report`}
              onPress={() =>
                router.push(mobileRoutes.reportTeacher(schoolId, row.id, range.from, range.to))
              }
              className="flex-row items-center justify-between gap-3 border-t border-slate-100 py-2.5 dark:border-slate-800"
            >
              <View className="flex-1">
                <Text className="font-medium text-slate-900 dark:text-slate-100">{row.name}</Text>
                <Text className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  {row.submissions}/{row.expected} submitted
                  {row.onTimeRate !== null ? ` · ${pct(row.onTimeRate)} on time` : ""}
                </Text>
              </View>
              <RateChip
                rate={row.rate}
                flagged={row.rate !== null && row.rate < LOW_ATTENDANCE_THRESHOLD}
              />
            </Pressable>
          ))}
      </Card>

      <PrimaryButton
        label={sharingCsv ? "Preparing CSV…" : "Export CSV"}
        onPress={shareCsv}
        loading={sharingCsv}
        disabled={sharingCsv || loading}
      />
      <Text className="text-center text-xs text-slate-500 dark:text-slate-400">
        Exports the visible {category === "classes" ? "class comparison" : `${category} report`}{" "}
        through the share sheet. PDF export stays on the web (AD-25).
      </Text>
    </Screen>
  );
}
