import { useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import {
  addDays,
  classRows,
  classSessionLog,
  LOW_ATTENDANCE_THRESHOLD,
  parseClassPulseError,
  schoolToday,
  teacherRows,
  teacherSubmissionRows,
} from "@classpulse/shared";

import { Card, Heading, LoadingState, Notice, PrimaryButton, Screen, SectionTitle } from "@/components/ui";
import {
  useAssignments,
  useAttendanceRange,
  useClasses,
  useMembers,
  useTeacherAttendanceRange,
} from "@/lib/api";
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

/** Individual teacher report (F18/AD-26 drill-down on mobile): own
 *  attendance timeline plus the submission record for each assigned class,
 *  over the window passed from the hub. CSV share is scoped to this teacher. */
export default function ReportTeacherScreen() {
  const { schoolId, teacherId, from, to } = useLocalSearchParams<{
    schoolId: string;
    teacherId: string;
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
  const teacherSessions = useTeacherAttendanceRange(schoolId, fromIso, toIso);
  const members = useMembers(schoolId);
  const assignments = useAssignments(schoolId);
  const classes = useClasses(schoolId);

  const activeClasses = useMemo(
    () => (classes.data ?? []).filter((classItem) => classItem.archived_at === null),
    [classes.data],
  );
  const classNames = useMemo(
    () => new Map(activeClasses.map((classItem) => [classItem.id, classItem.name])),
    [activeClasses],
  );
  const byClass = useMemo(
    () =>
      classRows(
        sessions.data ?? [],
        activeClasses.map((classItem) => ({ id: classItem.id, name: classItem.name })),
        [],
      ),
    [sessions.data, activeClasses],
  );

  const att = useMemo(
    () =>
      teacherRows(teacherSessions.data ?? [], members.data ?? []).find(
        (candidate) => candidate.membershipId === teacherId,
      ),
    [teacherSessions.data, members.data, teacherId],
  );
  const submission = useMemo(
    () =>
      teacherSubmissionRows(
        sessions.data ?? [],
        (assignments.data ?? []).map((assignment) => ({
          membership_id: assignment.membership_id,
          class_id: assignment.class_id,
          ended_at: assignment.ended_at ?? null,
        })),
        timeZone,
      ).get(teacherId ?? ""),
    [sessions.data, assignments.data, timeZone, teacherId],
  );
  const assignedClasses = useMemo(
    () =>
      (assignments.data ?? [])
        .filter(
          (assignment) =>
            assignment.membership_id === teacherId && (assignment.ended_at ?? null) === null,
        )
        .map((assignment) => {
          const classRow = byClass.find((candidate) => candidate.classId === assignment.class_id);
          const log = classSessionLog(sessions.data ?? [], assignment.class_id, timeZone);
          return {
            classId: assignment.class_id,
            className: classNames.get(assignment.class_id) ?? "—",
            sessionsHeld: classRow?.sessionsHeld ?? log.length,
            onTime: log.filter((session) => session.onTime).length,
            rate: classRow?.rate ?? null,
          };
        })
        .sort((a, b) => a.className.localeCompare(b.className)),
    [assignments.data, teacherId, byClass, sessions.data, timeZone, classNames],
  );
  const ownTimeline = useMemo(() => {
    const entries: Array<{ date: string; status: string }> = [];
    for (const session of teacherSessions.data ?? []) {
      for (const record of session.teacher_attendance_records ?? []) {
        if (record.membership_id === teacherId) {
          entries.push({ date: session.session_date, status: record.status });
        }
      }
    }
    return entries.sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [teacherSessions.data, teacherId]);

  const loading = teacherSessions.isLoading || assignments.isLoading || classes.isLoading;

  const shareCsv = async () => {
    if (!att) return;
    setShareError(null);
    setSharingCsv(true);
    try {
      await shareReportCsv(
        "teacher-report",
        fromIso,
        toIso,
        ["Date", "Own status"],
        ownTimeline.map((entry) => [entry.date, statusLabel[entry.status] ?? entry.status]),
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
        <Heading title="Teacher report" description="Reports are for principals and vice principals." />
      </Screen>
    );
  }

  return (
    <Screen edges={{ top: false }}>
      <Heading
        title={att?.teacherName ?? "Teacher report"}
        description={`Teacher report · ${fromIso} to ${toIso}`}
      />

      {shareError ? <Notice>{shareError}</Notice> : null}
      {teacherSessions.error ? (
        <Notice>{parseClassPulseError(teacherSessions.error).message}</Notice>
      ) : null}
      {loading ? <LoadingState label="Building report…" /> : null}

      {att ? (
        <View className="flex-row gap-3">
          <Card className="flex-1">
            <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">Attendance</Text>
            <Text
              className={`tabular-nums text-2xl font-bold ${
                att.rate !== null && att.rate < LOW_ATTENDANCE_THRESHOLD
                  ? "text-status-pending-text dark:text-status-pending-dark-text"
                  : "text-ink-primary dark:text-dark-ink-primary"
              }`}
            >
              {pct(att.rate)}
            </Text>
            <Text className="tabular-nums text-xs text-ink-muted dark:text-dark-ink-muted">
              {att.present} P · {att.late} L · {att.absent} A
            </Text>
          </Card>
          <Card className="flex-1">
            <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">Submissions</Text>
            <Text className="tabular-nums text-2xl font-bold text-ink-primary dark:text-dark-ink-primary">
              {submission ? `${submission.submissions} / ${submission.expected}` : "—"}
            </Text>
            <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
              {submission?.onTimeRate != null ? `${pct(submission.onTimeRate)} on time` : "No submissions"}
            </Text>
          </Card>
        </View>
      ) : !loading ? (
        <Card>
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
            No teacher attendance recorded in this range.
          </Text>
        </Card>
      ) : null}

      {assignedClasses.length > 0 ? (
        <Card>
          <SectionTitle>Assigned classes</SectionTitle>
          <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
            Submission discipline per class. Expected = school days × assigned classes.
          </Text>
          {assignedClasses.map((classRow) => (
            <View
              key={classRow.classId}
              className="flex-row items-center justify-between gap-3 border-t border-hairline py-2.5 dark:border-dark-border"
            >
              <View className="flex-1">
                <Text className="font-medium text-ink-primary dark:text-dark-ink-primary">
                  {classRow.className}
                </Text>
                <Text className="tabular-nums text-xs text-ink-muted dark:text-dark-ink-muted">
                  {classRow.sessionsHeld} sessions · {classRow.onTime} on time
                </Text>
              </View>
              <Text className="tabular-nums text-sm text-ink-primary dark:text-dark-ink-primary">
                {pct(classRow.rate)}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {ownTimeline.length > 0 ? (
        <Card>
          <SectionTitle>Own attendance by day</SectionTitle>
          <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">Newest first.</Text>
          {ownTimeline.map((entry, index) => (
            <View
              key={`${entry.date}-${index}`}
              className="flex-row items-center justify-between gap-3 border-t border-hairline py-2.5 dark:border-dark-border"
            >
              <Text className="tabular-nums flex-1 text-sm text-ink-primary dark:text-dark-ink-primary">
                {entry.date}
              </Text>
              <Text
                className={`rounded-md px-2 py-1 text-xs font-semibold ${statusStyles[entry.status] ?? statusStyles.absent}`}
              >
                {statusLabel[entry.status] ?? entry.status}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {att ? (
        <PrimaryButton
          label={sharingCsv ? "Preparing CSV…" : "Export teacher CSV"}
          onPress={shareCsv}
          loading={sharingCsv}
          disabled={sharingCsv || loading}
        />
      ) : null}
      <Text className="text-center text-xs text-ink-muted dark:text-dark-ink-muted">
        Shares this teacher&apos;s report via the share sheet. PDF export stays on the web (AD-25).
      </Text>
    </Screen>
  );
}
