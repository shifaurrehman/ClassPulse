import { useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import {
  addDays,
  classRows,
  classSessionLog,
  parseClassPulseError,
  schoolToday,
  studentRows,
} from "@classpulse/shared";

import { Card, Heading, LoadingState, Notice, PrimaryButton, Screen, SectionTitle } from "@/components/ui";
import { useAttendanceRange, useClasses, useEnrollments, useStudents } from "@/lib/api";
import { shareReportCsv } from "@/lib/share-csv";
import { useSchoolStore } from "@/lib/school-store";

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

/** Individual class report (F18/AD-26 drill-down on mobile): KPIs, the
 *  per-student breakdown, and the session-by-session submission log for the
 *  window passed from the hub. CSV share is scoped to this class. */
export default function ReportClassScreen() {
  const { schoolId, classId, from, to } = useLocalSearchParams<{
    schoolId: string;
    classId: string;
    from: string;
    to: string;
  }>();
  const active = useSchoolStore((state) => state.active);
  const role = active?.role;
  const canView = role === "principal" || role === "vice_principal";
  const timeZone = active?.timezone ?? "UTC";
  const today = schoolToday(timeZone);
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
      classRows(
        sessions.data ?? [],
        activeClasses.map((classItem) => ({ id: classItem.id, name: classItem.name })),
        enrollmentLikes,
      ).find((candidate) => candidate.classId === classId),
    [sessions.data, activeClasses, enrollmentLikes, classId],
  );
  const classSessions = useMemo(
    () => (sessions.data ?? []).filter((session) => session.class_id === classId),
    [sessions.data, classId],
  );
  const classStudents = useMemo(
    () =>
      studentRows(
        classSessions,
        (students.data ?? []).map((student) => ({
          id: student.id,
          full_name: student.full_name,
          inactive_at: student.inactive_at ?? null,
        })),
        enrollmentLikes,
        classNames,
      ),
    [classSessions, students.data, enrollmentLikes, classNames],
  );
  const sessionLog = useMemo(
    () => classSessionLog(sessions.data ?? [], classId ?? "", timeZone),
    [sessions.data, classId, timeZone],
  );

  const loading = sessions.isLoading || students.isLoading || classes.isLoading;

  const shareCsv = async () => {
    if (!row) return;
    setShareError(null);
    setSharingCsv(true);
    try {
      await shareReportCsv(
        `class-report-${row.className.toLowerCase().replace(/\s+/g, "-")}`,
        fromIso,
        toIso,
        ["Date recorded", "Student", "Present", "Late", "Absent", "Attendance rate"],
        classStudents.map((student) => [
          student.lastRecorded ?? "—",
          student.studentName,
          student.present,
          student.late,
          student.absent,
          pct(student.rate),
        ]),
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
        <Heading title="Class report" description="Reports are for principals and vice principals." />
      </Screen>
    );
  }

  return (
    <Screen edges={{ top: false }}>
      <Heading
        title={row?.className ?? "Class report"}
        description={`Class report · ${fromIso} to ${toIso}`}
      />

      {shareError ? <Notice>{shareError}</Notice> : null}
      {sessions.error ? (
        <Notice>{parseClassPulseError(sessions.error).message}</Notice>
      ) : null}
      {loading ? <LoadingState label="Building report…" /> : null}

      {row ? (
        <View className="flex-row flex-wrap gap-3">
          <Card className="flex-1">
            <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">Attendance</Text>
            <Text className="tabular-nums text-2xl font-bold text-ink-primary dark:text-dark-ink-primary">
              {pct(row.rate)}
            </Text>
            <Text className="tabular-nums text-xs text-ink-muted dark:text-dark-ink-muted">
              {row.present} P · {row.late} L · {row.absent} A
            </Text>
          </Card>
          <Card className="flex-1">
            <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">Roster · Sessions</Text>
            <Text className="tabular-nums text-2xl font-bold text-ink-primary dark:text-dark-ink-primary">
              {row.rosterSize} · {row.sessionsHeld}
            </Text>
            <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">Active · submitted</Text>
          </Card>
          <Card className="flex-1">
            <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">Flagged</Text>
            <Text className="tabular-nums text-2xl font-bold text-status-pending-text dark:text-status-pending-dark-text">
              {row.flaggedStudents}
            </Text>
            <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">Below 90% in class</Text>
          </Card>
        </View>
      ) : !loading ? (
        <Card>
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
            No sessions recorded for this class in this range.
          </Text>
        </Card>
      ) : null}

      {classStudents.length > 0 ? (
        <Card>
          <SectionTitle>Students</SectionTitle>
          <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
            Most at-risk first. Late counts toward present rate.
          </Text>
          {classStudents.map((student) => (
            <View
              key={student.studentId}
              className="flex-row items-center justify-between gap-3 border-t border-hairline py-2.5 dark:border-dark-border"
            >
              <View className="flex-1">
                <Text className="font-medium text-ink-primary dark:text-dark-ink-primary">
                  {student.studentName}
                </Text>
                <Text className="tabular-nums text-xs text-ink-muted dark:text-dark-ink-muted">
                  {student.present} P · {student.late} L · {student.absent} A
                </Text>
              </View>
              <Text
                className={`tabular-nums rounded-md px-2 py-1 text-xs font-semibold ${
                  student.lowAttendance
                    ? "bg-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text"
                    : "bg-status-present-bg text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text"
                }`}
              >
                {pct(student.rate)}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {sessionLog.length > 0 ? (
        <Card>
          <SectionTitle>Session log</SectionTitle>
          <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
            Newest first. On time = submitted the same school day.
          </Text>
          {sessionLog.map((session) => (
            <View
              key={session.sessionId}
              className="flex-row items-center justify-between gap-3 border-t border-hairline py-2.5 dark:border-dark-border"
            >
              <View className="flex-1">
                <Text className="tabular-nums text-sm text-ink-primary dark:text-dark-ink-primary">
                  {session.date}
                </Text>
                <Text className="tabular-nums text-xs text-ink-muted dark:text-dark-ink-muted">
                  {session.present} P · {session.late} L · {session.absent} A
                </Text>
              </View>
              <Text
                className={`rounded-md px-2 py-1 text-xs font-semibold ${
                  session.onTime
                    ? "bg-status-present-bg text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text"
                    : "bg-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text"
                }`}
              >
                {session.onTime ? "On time" : "Next day"}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {row ? (
        <PrimaryButton
          label={sharingCsv ? "Preparing CSV…" : "Export class CSV"}
          onPress={shareCsv}
          loading={sharingCsv}
          disabled={sharingCsv || loading}
        />
      ) : null}
      <Text className="text-center text-xs text-ink-muted dark:text-dark-ink-muted">
        Shares this class&apos;s report via the share sheet. PDF export stays on the web (AD-25).
      </Text>
    </Screen>
  );
}
