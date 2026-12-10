import { Link, useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";

import {
  mobileRoutes,
  parseClassPulseError,
  schoolToday,
} from "@classpulse/shared";

import {
  Card,
  Heading,
  LoadingState,
  Notice,
  Screen,
  SectionTitle,
} from "@/components/ui";
import { WorkspaceHeader } from "@/components/workspace-header";
import { useDaySummary, useMyTeacherAssignments } from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";

export default function DashboardScreen() {
  const { schoolId } = useLocalSearchParams<{ schoolId: string }>();
  const active = useSchoolStore((state) => state.active);
  const today = schoolToday(active?.timezone ?? "UTC");
  const principal = active?.role === "principal";
  const summary = useDaySummary(schoolId, today);
  const assignments = useMyTeacherAssignments(schoolId);
  const submittedCount = (summary.data ?? []).filter((row) => row.is_submitted).length;
  const notSubmitted = (summary.data ?? []).filter((row) => !row.is_submitted);
  const submitted = (summary.data ?? []).filter((row) => row.is_submitted);

  return (
    <Screen>
      <WorkspaceHeader />
      <Heading
        title="Dashboard"
        description={`Today · ${today} · School local time`}
      />

      {principal && summary.isLoading ? <LoadingState /> : null}
      {!principal && assignments.isLoading ? <LoadingState /> : null}
      {principal && summary.error ? (
        <Notice>{parseClassPulseError(summary.error).message}</Notice>
      ) : null}
      {!principal && assignments.error ? (
        <Notice>{parseClassPulseError(assignments.error).message}</Notice>
      ) : null}

      {principal ? (
        <>
          <View className="flex-row gap-3">
            <Card className="flex-1">
              <Text className="text-sm text-slate-600">Classes</Text>
              <Text className="text-2xl font-bold text-slate-950">
                {(summary.data ?? []).length}
              </Text>
            </Card>
            <Card className="flex-1">
              <Text className="text-sm text-slate-600">Submitted</Text>
              <Text className="text-2xl font-bold text-emerald-700">
                {submittedCount}
              </Text>
            </Card>
            <Card className="flex-1">
              <Text className="text-sm text-slate-600">Remaining</Text>
              <Text className="text-2xl font-bold text-amber-700">
                {notSubmitted.length}
              </Text>
            </Card>
          </View>

          <Card>
            <SectionTitle>Today&apos;s attendance</SectionTitle>
            {(summary.data ?? []).length === 0 && !summary.isLoading ? (
              <Text className="text-sm text-slate-600">
                No active classes yet. Classes are managed on the web app.
              </Text>
            ) : null}
            {notSubmitted.concat(submitted).map((row) => (
              <View
                key={row.class_id}
                className="flex-row items-center justify-between border-t border-slate-100 py-3"
              >
                <View className="flex-1 pr-3">
                  <Text className="font-semibold text-slate-900">{row.class_name}</Text>
                  <Text className="text-xs text-slate-500">
                    {row.is_submitted
                      ? `${row.present_count ?? 0} present · ${row.absent_count ?? 0} absent · ${row.late_count ?? 0} late`
                      : `${row.total_students ?? 0} students · not submitted`}
                  </Text>
                </View>
                <Text
                  className={`text-xs font-semibold ${
                    row.is_submitted ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {row.is_submitted ? "Submitted" : "Pending"}
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : (
        <Card>
          <SectionTitle>My assigned classes</SectionTitle>
          {(assignments.data ?? []).length === 0 && !assignments.isLoading ? (
            <Text className="text-sm text-slate-600">
              No classes are assigned to you in this School.
            </Text>
          ) : null}
          {(assignments.data ?? []).map((assignment) => (
            <Link
              key={assignment.id}
              href={`${mobileRoutes.attendance(schoolId)}?classId=${assignment.class_id}`}
              asChild
            >
              <Pressable className="flex-row items-center justify-between border-t border-slate-100 py-3">
                <Text className="font-semibold text-slate-900">
                  {assignment.class?.name ?? "Class"}
                </Text>
                <Text className="text-sm font-semibold text-pulse-700">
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
