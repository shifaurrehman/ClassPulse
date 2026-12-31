import { useState } from "react";
import { Link, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

import {
  mobileRoutes,
  parseClassPulseError,
  schoolToday,
} from "@classpulse/shared";

import { AttendanceGaugeCard } from "@/components/attendance-gauge-card";
import {
  Card,
  Heading,
  LoadingState,
  Notice,
  Screen,
  SectionTitle,
} from "@/components/ui";
import { WorkspaceHeader } from "@/components/workspace-header";
import { useDaySummary, useMembers, useMyTeacherAssignments, useTeacherAttendance } from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";
import { useSchoolId } from "@/lib/use-school-id";

type GaugeMode = "students" | "teachers";

export default function DashboardScreen() {
  const schoolId = useSchoolId();
  const active = useSchoolStore((state) => state.active);
  const today = schoolToday(active?.timezone ?? "UTC");
  // AD-18/AD-25: vice principals share the principal dashboard (day summary);
  // the teacher branch is for Teachers only.
  const isManagement = active?.role === "principal" || active?.role === "vice_principal";
  const router = useRouter();
  const [gaugeMode, setGaugeMode] = useState<GaugeMode>("students");
  const summary = useDaySummary(schoolId, today);
  const assignments = useMyTeacherAssignments(schoolId);
  const teacherAttendance = useTeacherAttendance(schoolId, today);
  const members = useMembers(schoolId);
  const submittedCount = (summary.data ?? []).filter((row) => row.is_submitted).length;
  const notSubmitted = (summary.data ?? []).filter((row) => !row.is_submitted);
  const submitted = (summary.data ?? []).filter((row) => row.is_submitted);

  // Gauge inputs: today's student totals from the day summary, teacher
  // totals from the teacher-attendance session (web dashboard parity).
  const studentTotals = submitted.reduce(
    (acc, row) => ({
      present: acc.present + (row.present_count ?? 0),
      late: acc.late + (row.late_count ?? 0),
      absent: acc.absent + (row.absent_count ?? 0),
    }),
    { present: 0, late: 0, absent: 0 },
  );
  const teacherRecords = teacherAttendance.data?.records ?? [];
  const teacherTotals = teacherRecords.reduce(
    (acc, record) => {
      if (record.status === "present") acc.present += 1;
      else if (record.status === "late") acc.late += 1;
      else if (record.status === "absent") acc.absent += 1;
      return acc;
    },
    { present: 0, late: 0, absent: 0 },
  );

  // Stat-card fractions: marked vs expected for classes, students, teachers.
  const studentsMarked = studentTotals.present + studentTotals.late + studentTotals.absent;
  const rosterTotal = (summary.data ?? []).reduce(
    (acc, row) => acc + (row.total_students ?? 0),
    0,
  );
  const teacherTotal = (members.data ?? []).filter((member) => member.role === "teacher").length;

  return (
    <Screen edges={{ top: false, bottom: false }}>
      <WorkspaceHeader />
      <Heading
        title="Dashboard"
        description={`Today · ${today} · School local time`}
      />

      {isManagement && summary.isLoading ? <LoadingState /> : null}
      {!isManagement && assignments.isLoading ? <LoadingState /> : null}
      {isManagement && summary.error ? (
        <Notice>{parseClassPulseError(summary.error).message}</Notice>
      ) : null}
      {!isManagement && assignments.error ? (
        <Notice>{parseClassPulseError(assignments.error).message}</Notice>
      ) : null}

      {isManagement ? (
        <>
          <AttendanceGaugeCard
            mode={gaugeMode}
            onModeChange={setGaugeMode}
            studentTotals={studentTotals}
            teacherTotals={teacherTotals}
            teacherCount={teacherRecords.length}
            classesPending={notSubmitted.length}
            teacherPending={teacherRecords.length === 0}
            isLoading={summary.isLoading || teacherAttendance.isLoading}
          />

          <View className="flex-row gap-3">
            <Card className="flex-1">
              <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">Classes</Text>
              <Text className="tabular-nums text-2xl font-bold text-ink-primary dark:text-dark-ink-primary">
                {submittedCount}
                <Text className="text-lg font-semibold text-ink-muted dark:text-dark-ink-muted">
                  /{summary.data?.length ?? 0}
                </Text>
              </Text>
              <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">submitted</Text>
            </Card>
            <Card className="flex-1">
              <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">Students</Text>
              <Text className="tabular-nums text-2xl font-bold text-ink-primary dark:text-dark-ink-primary">
                {studentsMarked}
                <Text className="text-lg font-semibold text-ink-muted dark:text-dark-ink-muted">
                  /{rosterTotal}
                </Text>
              </Text>
              <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">marked today</Text>
            </Card>
            <Card className="flex-1">
              <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">Teachers</Text>
              <Text className="tabular-nums text-2xl font-bold text-ink-primary dark:text-dark-ink-primary">
                {teacherTotal === 0 ? "—" : teacherRecords.length}
                {teacherTotal > 0 ? (
                  <Text className="text-lg font-semibold text-ink-muted dark:text-dark-ink-muted">
                    /{teacherTotal}
                  </Text>
                ) : null}
              </Text>
              <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">marked</Text>
            </Card>
          </View>

          <Card>
            <SectionTitle>Today&apos;s attendance</SectionTitle>
            {(summary.data ?? []).length === 0 && !summary.isLoading ? (
              <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
                No active classes yet. Create the first class from the Classes tab.
              </Text>
            ) : null}
            {notSubmitted.concat(submitted).map((row) => (
              <View
                key={row.class_id}
                className="flex-row items-center justify-between border-t border-hairline py-3 dark:border-dark-border"
              >
                <View className="flex-1 pr-3">
                  <Text className="font-semibold text-ink-primary dark:text-dark-ink-primary">{row.class_name}</Text>
                  <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
                    {row.is_submitted
                      ? `${row.present_count ?? 0} present · ${row.absent_count ?? 0} absent · ${row.late_count ?? 0} late`
                      : `${row.total_students ?? 0} students · not submitted`}
                  </Text>
                </View>
                <Text
                  className={`rounded-md px-2 py-1 text-xs font-semibold ${
                    row.is_submitted
                      ? "bg-status-present-bg text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text"
                      : "bg-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text"
                  }`}
                >
                  {row.is_submitted ? "Submitted" : "Pending"}
                </Text>
              </View>
            ))}
          </Card>

          <Card>
            <SectionTitle>Management</SectionTitle>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(mobileRoutes.students(schoolId))}
            >
              <View className="flex-row items-center justify-between border-t border-hairline py-2.5 dark:border-dark-border">
                <Text className="font-medium text-ink-primary dark:text-dark-ink-primary">Students</Text>
                <Text className="text-xs font-semibold text-brand-700 dark:text-brand-400">Manage →</Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(mobileRoutes.teachers(schoolId))}
            >
              <View className="flex-row items-center justify-between border-t border-hairline py-2.5 dark:border-dark-border">
                <Text className="font-medium text-ink-primary dark:text-dark-ink-primary">Teachers</Text>
                <Text className="text-xs font-semibold text-brand-700 dark:text-brand-400">Manage →</Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(mobileRoutes.fees(schoolId))}
            >
              <View className="flex-row items-center justify-between border-t border-hairline py-2.5 dark:border-dark-border">
                <Text className="font-medium text-ink-primary dark:text-dark-ink-primary">Fees</Text>
                <Text className="text-xs font-semibold text-brand-700 dark:text-brand-400">Manage →</Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(mobileRoutes.reports(schoolId))}
            >
              <View className="flex-row items-center justify-between border-t border-hairline py-2.5 dark:border-dark-border">
                <Text className="font-medium text-ink-primary dark:text-dark-ink-primary">Reports</Text>
                <Text className="text-xs font-semibold text-brand-700 dark:text-brand-400">View →</Text>
              </View>
            </Pressable>
          </Card>
        </>
      ) : (
        <Card>
          <SectionTitle>My assigned classes</SectionTitle>
          {(assignments.data ?? []).length === 0 && !assignments.isLoading ? (
            <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
              No classes are assigned to you in this School.
            </Text>
          ) : null}
          {(assignments.data ?? []).map((assignment) => (
            <Link
              key={assignment.id}
              href={`${mobileRoutes.attendance(schoolId)}?classId=${assignment.class_id}`}
              asChild
            >
              <Pressable className="flex-row items-center justify-between border-t border-hairline py-3 dark:border-dark-border">
                <Text className="font-semibold text-ink-primary dark:text-dark-ink-primary">
                  {assignment.class?.name ?? "Class"}
                </Text>
                <Text className="text-sm font-semibold text-brand-700 dark:text-brand-400">
                  Take attendance →
                </Text>
              </Pressable>
            </Link>
          ))}
        </Card>
      )}
    </Screen>
  );
}
