import { useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { addDays, parseClassPulseError, schoolToday, studentRows, studentTimeline } from "@classpulse/shared";

import { Card, Heading, LoadingState, Notice, PrimaryButton, Screen, SectionTitle } from "@/components/ui";
import { useAttendanceRange, useClasses, useEnrollments, useStudents } from "@/lib/api";
import { shareReportCsv } from "@/lib/share-csv";
import { useSchoolStore } from "@/lib/school-store";

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

const statusStyles: Record<string, string> = {
  present:
    "bg-status-present-bg text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text",
  late: "bg-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text",
  absent:
    "bg-status-absent-bg text-status-absent-text dark:bg-status-absent-dark-bg dark:text-status-absent-dark-text",
};
const statusLabel: Record<string, string> = { present: "Present", late: "Late", absent: "Absent" };

/** Individual student report (F18/AD-26 drill-down on mobile): summary KPIs
 *  + the day-by-day timeline for the window passed from the hub. CSV share
 *  is scoped to this student; the parent-ready PDF stays web-only (AD-25). */
export default function ReportStudentScreen() {
  const { schoolId, studentId, from, to } = useLocalSearchParams<{
    schoolId: string;
    studentId: string;
    from: string;
    to: string;
  }>();
  const active = useSchoolStore((state) => state.active);
  const role = active?.role;
  const canView = role === "principal" || role === "vice_principal";
  const today = schoolToday(active?.timezone ?? "UTC");
  const fromIso = from ?? addDays(today, -6);
  const toIso = to ?? today;

  const [shareError, setShareError] = useState<string | null>(null);
  const [sharingCsv, setSharingCsv] = useState(false);

  const sessions = useAttendanceRange(schoolId, fromIso, toIso);
  const students = useStudents(schoolId);
  const enrollments = useEnrollments(schoolId);
  const classes = useClasses(schoolId);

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

  const row = useMemo(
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
      ).find((candidate) => candidate.studentId === studentId),
    [sessions.data, students.data, enrollmentLikes, classNames, studentId],
  );
  const timeline = useMemo(
    () => studentTimeline(sessions.data ?? [], studentId ?? "", classNames),
    [sessions.data, studentId, classNames],
  );

  const loading = sessions.isLoading || students.isLoading || classes.isLoading;

  const shareCsv = async () => {
    if (!row) return;
    setShareError(null);
    setSharingCsv(true);
    try {
      await shareReportCsv(
        "student-report",
        fromIso,
        toIso,
        ["Date", "Class", "Status"],
        timeline.map((entry) => [entry.date, entry.className, statusLabel[entry.status] ?? entry.status]),
      );
    } catch (error) {
      setShareError(error instanceof Error ? error.message : "Could not export the CSV.");
    } finally {
      setSharingCsv(false);
    }
  };

  if (!canView) {
    return (
      <Screen edges={{ top: false }}>
        <Heading title="Student report" description="Reports are for principals and vice principals." />
      </Screen>
    );
  }

  return (
    <Screen edges={{ top: false }}>
      <Heading
        title={row?.studentName ?? "Student report"}
        description={`${row?.className ?? "—"} · ${fromIso} to ${toIso}`}
      />

      {shareError ? <Notice>{shareError}</Notice> : null}
      {sessions.error ? (
        <Notice>{parseClassPulseError(sessions.error).message}</Notice>
      ) : null}
      {loading ? <LoadingState label="Building report…" /> : null}

      {row ? (
        <View className="flex-row gap-3">
          <Card className="flex-1">
            <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">Attendance</Text>
            <Text
              className={`tabular-nums text-2xl font-bold ${
                row.lowAttendance
                  ? "text-status-pending-text dark:text-status-pending-dark-text"
                  : "text-status-present-text dark:text-status-present-dark-text"
              }`}
            >
              {pct(row.rate)}
            </Text>
            <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
              {row.lowAttendance ? "Below the 90% threshold" : "At or above 90%"}
            </Text>
          </Card>
          <Card className="flex-1">
            <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">Present · Late · Absent</Text>
            <Text className="tabular-nums text-xl font-bold text-ink-primary dark:text-dark-ink-primary">
              {row.present} · {row.late} · {row.absent}
            </Text>
            <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">Late counts as present</Text>
          </Card>
        </View>
      ) : !loading ? (
        <Card>
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
            No attendance recorded for this student in this range.
          </Text>
        </Card>
      ) : null}

      {timeline.length > 0 ? (
        <Card>
          <SectionTitle>Attendance by day</SectionTitle>
          <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
            Every recorded session, newest first.
          </Text>
          {timeline.map((entry, index) => (
            <View
              key={`${entry.date}-${index}`}
              className="flex-row items-center justify-between gap-3 border-t border-hairline py-2.5 dark:border-dark-border"
            >
              <View className="flex-1">
                <Text className="tabular-nums text-sm text-ink-primary dark:text-dark-ink-primary">{entry.date}</Text>
                <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">{entry.className}</Text>
              </View>
              <Text
                className={`rounded-md px-2 py-1 text-xs font-semibold ${statusStyles[entry.status] ?? statusStyles.absent}`}
              >
                {statusLabel[entry.status] ?? entry.status}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {row ? (
        <PrimaryButton
          label={sharingCsv ? "Preparing CSV…" : "Export student CSV"}
          onPress={shareCsv}
          loading={sharingCsv}
          disabled={sharingCsv || loading}
        />
      ) : null}
      <Text className="text-center text-xs text-ink-muted dark:text-dark-ink-muted">
        Shares this student&apos;s report via the share sheet. PDF export stays on the web (AD-25).
      </Text>
    </Screen>
  );
}
