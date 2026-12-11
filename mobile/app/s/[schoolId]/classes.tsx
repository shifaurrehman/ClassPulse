import { Link, useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { mobileRoutes, parseClassPulseError } from "@classpulse/shared";

import {
  Card,
  Heading,
  LoadingState,
  Notice,
  Screen,
} from "@/components/ui";
import { WorkspaceHeader } from "@/components/workspace-header";
import {
  useClasses,
  useMyTeacherAssignments,
} from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";

export default function ClassesScreen() {
  const { schoolId } = useLocalSearchParams<{ schoolId: string }>();
  const role = useSchoolStore((state) => state.active?.role);
  const principal = role === "principal";
  const classes = useClasses(schoolId);
  const assignments = useMyTeacherAssignments(schoolId);
  const loading = principal ? classes.isLoading : assignments.isLoading;
  const error = principal ? classes.error : assignments.error;

  return (
    <Screen>
      <WorkspaceHeader />
      <Heading
        title={principal ? "Classes" : "My classes"}
        description={
          principal
            ? "Active classes in the current School."
            : "Only classes with your active Teacher assignment are shown."
        }
      />
      {loading ? <LoadingState /> : null}
      {error ? <Notice>{parseClassPulseError(error).message}</Notice> : null}

      {principal
        ? (classes.data ?? []).map((classItem) => (
            <Card key={classItem.id}>
              <Text className="text-lg font-semibold text-slate-950 dark:text-slate-50">
                {classItem.name}
              </Text>
              <Text className="text-sm text-slate-500 dark:text-slate-400">Current academic year</Text>
            </Card>
          ))
        : (assignments.data ?? []).map((assignment) => (
            <Link
              key={assignment.id}
              href={`${mobileRoutes.attendance(schoolId)}?classId=${assignment.class_id}`}
              asChild
            >
              <Pressable className="rounded-2xl active:opacity-80">
                <Card>
                  <View className="flex-row items-center justify-between">
                    <Text className="text-lg font-semibold text-slate-950 dark:text-slate-50">
                      {assignment.class?.name ?? "Class"}
                    </Text>
                    <Text className="text-sm font-semibold text-brand-700 dark:text-brand-400">
                      Attendance →
                    </Text>
                  </View>
                  <Text className="text-sm text-slate-500 dark:text-slate-400">
                    View roster and take today&apos;s attendance.
                  </Text>
                </Card>
              </Pressable>
            </Link>
          ))}

      {!loading && !error && principal && classes.data?.length === 0 ? (
        <Card>
          <Text className="text-sm text-slate-600 dark:text-slate-400">
            No active classes. Principals manage classes on the web app.
          </Text>
        </Card>
      ) : null}
      {!loading && !error && !principal && assignments.data?.length === 0 ? (
        <Card>
          <Text className="text-sm text-slate-600 dark:text-slate-400">
            No classes are assigned to you yet.
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}
