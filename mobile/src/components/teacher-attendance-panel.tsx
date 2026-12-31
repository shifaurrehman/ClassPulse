import { useMemo, useState } from "react";
import { useNetInfo } from "@react-native-community/netinfo";
import { Pressable, Text, View } from "react-native";

import {
  ATTENDANCE_STATUS_META,
  cycleStatus,
  parseClassPulseError,
  statusFor,
  type AttendanceDraft,
} from "@classpulse/shared";

import {
  Card,
  LoadingState,
  Notice,
  PrimaryButton,
  SectionTitle,
} from "@/components/ui";
import {
  useMembers,
  useSubmitTeacherAttendance,
  useTeacherAttendance,
} from "@/lib/api";

const statusClasses: Record<string, { background: string; text: string }> = {
  present: {
    background: "bg-status-present-bg dark:bg-status-present-dark-bg",
    text: "text-status-present-text dark:text-status-present-dark-text",
  },
  absent: {
    background: "bg-status-absent-bg dark:bg-status-absent-dark-bg",
    text: "text-status-absent-text dark:text-status-absent-dark-text",
  },
  late: {
    background: "bg-status-pending-bg dark:bg-status-pending-dark-bg",
    text: "text-status-pending-text dark:text-status-pending-dark-text",
  },
};

/** AD-19 teacher attendance on mobile (AD-25 parity): one submission per
 *  School per day, taken by a vice principal or the principal. The teacher
 *  roster defaults to present (AR-03 analogue), tap cycles present → absent →
 *  late, and the submit is one atomic `submit_teacher_attendance` call —
 *  mirroring the web Attendance → Teachers tab. Already-submitted days are
 *  immutable (no corrections in v1 — AD-19). */
export function TeacherAttendancePanel({
  schoolId,
  today,
  timeZone,
}: {
  schoolId: string;
  today: string;
  timeZone: string;
}) {
  const members = useMembers(schoolId);
  const attendance = useTeacherAttendance(schoolId, today);
  const submit = useSubmitTeacherAttendance(schoolId, today);
  const [draft, setDraft] = useState<AttendanceDraft>({});
  const { isConnected, isInternetReachable } = useNetInfo();
  const offline = isConnected === false || isInternetReachable === false;

  const roster = useMemo(
    () => (members.data ?? []).filter((m) => m.role === "teacher"),
    [members.data],
  );
  const exceptions = useMemo(
    () =>
      roster.filter((m) => statusFor(draft, m.id) !== "present").length,
    [draft, roster],
  );

  if (members.isLoading || attendance.isLoading) {
    return <LoadingState label="Loading teacher attendance…" />;
  }
  if (members.error) {
    return <Notice>{parseClassPulseError(members.error).message}</Notice>;
  }
  if (attendance.error) {
    return <Notice>{parseClassPulseError(attendance.error).message}</Notice>;
  }

  // Read-only: today's submission exists (immutable — AD-19).
  if (attendance.data) {
    const time = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
    }).format(new Date(attendance.data.session.submitted_at));
    return (
      <Card>
        <SectionTitle>Teacher attendance</SectionTitle>
        <Notice variant="success">
          Submitted {attendance.data.session.session_date} at {time} — immutable for the day.
        </Notice>
        {attendance.data.records.length === 0 ? (
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
            No teachers were on the roster that day.
          </Text>
        ) : (
          attendance.data.records.map((record) => (
            <View
              key={record.id}
              className="flex-row items-center justify-between border-t border-hairline py-2 dark:border-dark-border"
            >
              <Text className="flex-1 pr-3 font-medium text-ink-primary dark:text-dark-ink-primary">
                {record.membership?.profile?.display_name ??
                  record.membership?.profile?.email ??
                  "Teacher"}
              </Text>
              <Text
                className={`rounded-md px-2 py-1 text-xs font-semibold ${
                  statusClasses[record.status].background
                } ${statusClasses[record.status].text}`}
              >
                {ATTENDANCE_STATUS_META[record.status].label}
              </Text>
            </View>
          ))
        )}
      </Card>
    );
  }

  // Submission form: full teacher roster defaulted present, exceptions toggled.
  return (
    <Card>
      <SectionTitle>Teacher attendance</SectionTitle>
      <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
        Everyone defaults to present — mark exceptions, then submit. One submission per day.
      </Text>
      {roster.length === 0 ? (
        <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
          No teachers in this School yet — invite one under Teachers.
        </Text>
      ) : (
        <>
          {roster.map((member) => {
            const status = statusFor(draft, member.id);
            const name =
              member.profile?.display_name ?? member.profile?.email ?? "Teacher";
            return (
              <View
                key={member.id}
                className="flex-row items-center justify-between border-t border-hairline py-2 dark:border-dark-border"
              >
                <Text className="flex-1 pr-3 font-medium text-ink-primary dark:text-dark-ink-primary">
                  {name}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${name}: ${ATTENDANCE_STATUS_META[status].label}. Tap to change status.`}
                  className={`min-w-28 rounded-lg border border-hairline px-3 py-2 dark:border-dark-border ${
                    statusClasses[status].background
                  }`}
                  onPress={() => setDraft((current) => cycleStatus(current, member.id))}
                >
                  <Text
                    className={`text-center text-sm font-semibold ${statusClasses[status].text}`}
                  >
                    {ATTENDANCE_STATUS_META[status].label}
                  </Text>
                </Pressable>
              </View>
            );
          })}
          {offline ? (
            <Notice>
              You appear to be offline. Attendance submission needs a connection — nothing is queued or saved.
            </Notice>
          ) : null}
          {submit.error ? (
            <Notice>{parseClassPulseError(submit.error).message}</Notice>
          ) : null}
          <PrimaryButton
            label="Submit teacher attendance"
            loading={submit.isPending}
            disabled={offline || submit.isPending}
            onPress={() =>
              submit.mutate(
                roster.map((m) => ({
                  membership_id: m.id,
                  status: statusFor(draft, m.id),
                })),
              )
            }
          />
          {exceptions > 0 ? (
            <Text className="text-xs tabular-nums text-ink-muted dark:text-dark-ink-muted">
              {exceptions} exception{exceptions === 1 ? "" : "s"} marked
            </Text>
          ) : null}
        </>
      )}
    </Card>
  );
}