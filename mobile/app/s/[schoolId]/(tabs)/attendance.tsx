import { useEffect, useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNetInfo } from "@react-native-community/netinfo";
import { Pressable, Text, View } from "react-native";

import {
  ATTENDANCE_STATUS_META,
  NEXT_STATUS,
  addDays,
  cycleStatus,
  isClassPulseCode,
  parseClassPulseError,
  qk,
  schoolToday,
  statusFor,
  submitAttendanceSchema,
  type AttendanceStatus,
  type SubmitAttendanceResult,
} from "@classpulse/shared";

import {
  Card,
  Heading,
  InlineAction,
  LoadingState,
  Notice,
  PrimaryButton,
  Screen,
  SectionTitle,
  TextField,
} from "@/components/ui";
import { WorkspaceHeader } from "@/components/workspace-header";
import { TeacherAttendancePanel } from "@/components/teacher-attendance-panel";
import {
  useAttendanceHistory,
  useAttendanceRecords,
  useStudentAttendanceHistory,
  useDaySummary,
  useMyTeacherAssignments,
  useRoster,
} from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";
import { useSchoolId } from "@/lib/use-school-id";
import { getSupabaseClient } from "@/lib/supabase";

const statusClasses: Record<AttendanceStatus, { background: string; text: string }> = {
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

function SessionRecords({
  schoolId,
  sessionId,
}: {
  schoolId: string;
  sessionId: string;
}) {
  const records = useAttendanceRecords(schoolId, sessionId);
  const isPrincipal = useSchoolStore((state) => state.active?.role === "principal");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  // F15 corrections (principal only — AR-06; the RPC guards anyway): a draft
  // of only the changed records + an optional audited note.
  const [correcting, setCorrecting] = useState(false);
  const [changes, setChanges] = useState<Record<string, AttendanceStatus>>({});
  const [note, setNote] = useState("");
  const queryClient = useQueryClient();
  const supabase = getSupabaseClient();

  useEffect(() => {
    setSelectedStudentId(null);
    setCorrecting(false);
    setChanges({});
    setNote("");
  }, [sessionId]);

  const correct = useMutation({
    mutationFn: async () => {
      const payload = Object.entries(changes).map(([record_id, status]) => ({
        record_id,
        status,
      }));
      if (payload.length === 0) {
        throw new Error("Change at least one status first.");
      }
      const { error } = await supabase.rpc("correct_attendance", {
        p_session_id: sessionId,
        p_records: payload,
        p_note: note.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: qk.school(schoolId).session(sessionId),
      });
      await queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
      setCorrecting(false);
      setChanges({});
      setNote("");
    },
  });

  const dirtyCount = Object.keys(changes).length;

  const cycleRecord = (record: {
    id: string;
    status: AttendanceStatus;
    student?: { full_name?: string | null } | null;
  }) => {
    setChanges((current) => {
      const effective = current[record.id] ?? record.status;
      const next = NEXT_STATUS[effective];
      const draft = { ...current };
      if (next === record.status) delete draft[record.id];
      else draft[record.id] = next;
      return draft;
    });
  };

  if (records.isLoading) return <LoadingState label="Loading attendance records…" />;
  if (records.error) {
    return <Notice>{parseClassPulseError(records.error).message}</Notice>;
  }
  if (!records.data?.length) {
    return (
      <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">No records were returned.</Text>
    );
  }

  return (
    <View className="gap-2">
      {records.data.map((record) => {
        const effective =
          correcting && changes[record.id] !== undefined
            ? changes[record.id]
            : record.status;
        const name = record.student?.full_name ?? "Student";
        return (
          <View
            key={record.id}
            className="flex-row items-start justify-between border-t border-hairline py-2 dark:border-dark-border"
          >
            <Pressable
              accessibilityRole="button"
              className="flex-1 pr-3"
              onPress={() =>
                setSelectedStudentId((current) =>
                  current === record.student_id ? null : record.student_id,
                )
              }
            >
              <Text className="font-medium text-brand-700 dark:text-brand-400">
                {name} · history
              </Text>
              {record.correction_note ? (
                <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
                  Correction: {record.correction_note}
                </Text>
              ) : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                correcting
                  ? `${name}: ${ATTENDANCE_STATUS_META[effective].label}. Tap to change status.`
                  : `${name}: ${ATTENDANCE_STATUS_META[record.status].label}.`
              }
              className={`min-w-28 rounded-lg border px-3 py-2 ${
                correcting ? "border-hairline dark:border-dark-border" : ""
              } ${statusClasses[effective].background}`}
              disabled={!correcting}
              onPress={() => correcting && cycleRecord(record)}
            >
              <Text
                className={`text-center text-sm font-semibold ${statusClasses[effective].text}`}
              >
                {ATTENDANCE_STATUS_META[effective].label}
              </Text>
            </Pressable>
          </View>
        );
      })}
      {isPrincipal ? (
        correcting ? (
          <View className="gap-3">
            <TextField
              label="Correction note (optional)"
              value={note}
              onChangeText={(value) => setNote(value.slice(0, 500))}
              placeholder="e.g. Parent called — arrived late"
              autoCapitalize="sentences"
            />
            {correct.error ? (
              <Notice>{parseClassPulseError(correct.error).message}</Notice>
            ) : null}
            <View className="flex-row gap-2">
              <View className="flex-1">
                <PrimaryButton
                  variant="outline"
                  label="Cancel"
                  onPress={() => {
                    setCorrecting(false);
                    setChanges({});
                    setNote("");
                  }}
                />
              </View>
              <View className="flex-1">
                <PrimaryButton
                  label={
                    dirtyCount > 0 ? `Save correction (${dirtyCount})` : "Save correction"
                  }
                  loading={correct.isPending}
                  disabled={correct.isPending || dirtyCount === 0}
                  onPress={() => correct.mutate()}
                />
              </View>
            </View>
          </View>
        ) : (
          <InlineAction
            label="Correct this session"
            onPress={() => setCorrecting(true)}
          />
        )
      ) : null}
      {selectedStudentId ? (
        <StudentHistory schoolId={schoolId} studentId={selectedStudentId} />
      ) : null}
    </View>
  );
}

function StudentHistory({
  schoolId,
  studentId,
}: {
  schoolId: string;
  studentId: string;
}) {
  const active = useSchoolStore((state) => state.active);
  const today = schoolToday(active?.timezone ?? "UTC");
  const history = useStudentAttendanceHistory(schoolId, studentId, today);

  if (history.isLoading) return <LoadingState label="Loading student history…" />;
  if (history.error) {
    return <Notice>{parseClassPulseError(history.error).message}</Notice>;
  }
  if (!history.data?.length) {
    return <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">No recent records for this student.</Text>;
  }

  return (
    <View className="rounded-xl bg-surface p-3 dark:bg-dark-elevated">
      <Text className="mb-2 text-sm font-semibold text-ink-primary dark:text-dark-ink-primary">
        Student history · last 30 days
      </Text>
      {history.data.map((record) => (
        <View
          key={record.id}
          className="flex-row justify-between border-t border-hairline py-2 dark:border-dark-border"
        >
          <Text className="flex-1 pr-2 text-xs text-ink-secondary dark:text-dark-ink-secondary">
            {record.session?.class?.name ?? "Class"} · {record.session?.session_date ?? ""}
          </Text>
          <Text
            className={`rounded-md px-2 py-1 text-xs font-semibold ${statusClasses[record.status].background} ${statusClasses[record.status].text}`}
          >
            {ATTENDANCE_STATUS_META[record.status].label}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function AttendanceScreen() {
  const schoolId = useSchoolId();
  const { classId: routeClassId } = useLocalSearchParams<{ classId?: string }>();
  const requestedClassId = Array.isArray(routeClassId)
    ? routeClassId[0]
    : routeClassId;
  const active = useSchoolStore((state) => state.active);
  const role = active?.role;
  const isPrincipal = role === "principal";
  // AD-18/AD-25: vice principals join the principal branch (they could take
  // teacher attendance) — the submission flow stays teacher-only.
  const isManagement = isPrincipal || role === "vice_principal";
  const today = schoolToday(active?.timezone ?? "UTC");
  const [teacherSection, setTeacherSection] = useState<"students" | "teachers">(
    "students",
  );
  const assignments = useMyTeacherAssignments(schoolId);
  const assignedClassIds = new Set(
    (assignments.data ?? []).map((assignment) => assignment.class_id),
  );
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const summary = useDaySummary(schoolId, today);
  const [historyDays, setHistoryDays] = useState(30);
  const history = useAttendanceHistory(schoolId, today, historyDays);
  const classId =
    requestedClassId && assignedClassIds.has(requestedClassId)
      ? requestedClassId
      : selectedClassId && assignedClassIds.has(selectedClassId)
        ? selectedClassId
        : null;
  const roster = useRoster(schoolId, isManagement ? null : classId);
  const queryClient = useQueryClient();
  const supabase = getSupabaseClient();
  const { isConnected, isInternetReachable } = useNetInfo();
  const offline = isConnected === false || isInternetReachable === false;
  const [success, setSuccess] = useState<SubmitAttendanceResult | null>(null);
  const historyKey = qk.school(schoolId).history(addDays(today, -historyDays), today);
  const existingSession = useMemo(
    () =>
      classId
        ? (history.data ?? []).find(
            (session) =>
              session.class_id === classId && session.session_date === today,
          ) ?? null
        : null,
    [classId, history.data, today],
  );
  const selectedHistorySession = useMemo(
    () =>
      (history.data ?? []).find((session) => session.id === selectedSessionId) ??
      null,
    [history.data, selectedSessionId],
  );

  useEffect(() => {
    if (requestedClassId) setSelectedClassId(requestedClassId);
  }, [requestedClassId]);

  useEffect(() => {
    if (!roster.data) return;
    setStatuses(
      Object.fromEntries(
        roster.data.map((enrollment) => [enrollment.student_id, "present"]),
      ),
    );
    setSuccess(null);
  }, [classId, roster.data]);

  const submit = useMutation({
    mutationFn: async (): Promise<SubmitAttendanceResult> => {
      if (!classId) throw new Error("Choose one of your assigned classes first.");
      if (!roster.data?.length) throw new Error("This class has no active students.");
      const input = submitAttendanceSchema.safeParse({
        class_id: classId,
        session_date: today,
        records: roster.data.map((enrollment) => ({
          student_id: enrollment.student_id,
          status: statuses[enrollment.student_id] ?? "present",
        })),
      });
      if (!input.success) {
        throw new Error(input.error.issues[0]?.message ?? "Attendance data is invalid.");
      }
      const { data, error } = await supabase.rpc("submit_attendance", {
        p_class_id: input.data.class_id,
        p_session_date: input.data.session_date,
        p_records: input.data.records,
      });
      if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data;
      if (!result) throw new Error("Attendance submission returned no result.");
      return result as SubmitAttendanceResult;
    },
    onSuccess: async (result) => {
      setSuccess(result);
      await queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
      await queryClient.invalidateQueries({ queryKey: historyKey });
    },
    onError: async (error) => {
      if (isClassPulseCode(error, "already_submitted")) {
        await queryClient.invalidateQueries({ queryKey: historyKey });
      }
    },
  });

  const selectedAssignment = (assignments.data ?? []).find(
    (assignment) => assignment.class_id === classId,
  );

  return (
    <Screen edges={{ top: false, bottom: false }}>
      <WorkspaceHeader />
      <Heading
        title={isManagement ? "Attendance overview" : "Take attendance"}
        description={
          isManagement
            ? `School-local day · ${today}`
            : `Mark exceptions for today · ${today}`
        }
      />

      {isManagement ? (
        <View className="flex-row gap-2">
          {(["students", "teachers"] as const).map((section) => (
            <Pressable
              key={section}
              accessibilityRole="button"
              accessibilityLabel={`Show ${section} attendance`}
              onPress={() => setTeacherSection(section)}
              className={`rounded-lg border px-3 py-1.5 ${
                teacherSection === section
                  ? "border-brand bg-brand-soft"
                  : "border-hairline dark:border-dark-border"
              }`}
            >
              <Text
                className={`text-xs font-medium ${
                  teacherSection === section
                    ? "text-brand-700 dark:text-brand-400"
                    : "text-ink-secondary dark:text-dark-ink-secondary"
                }`}
              >
                {section === "students" ? "Students" : "Teachers"}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {isManagement && teacherSection === "teachers" ? (
        <TeacherAttendancePanel
          schoolId={schoolId}
          today={today}
          timeZone={active?.timezone ?? "UTC"}
        />
      ) : isManagement ? (
        <>
          {summary.isLoading ? <LoadingState /> : null}
          {summary.error ? (
            <Notice>{parseClassPulseError(summary.error).message}</Notice>
          ) : null}
          {(summary.data ?? []).map((row) => (
            <Card key={row.class_id}>
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1">
                  <Text className="font-semibold text-ink-primary dark:text-dark-ink-primary">{row.class_name}</Text>
                  <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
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
            </Card>
          ))}
          {!summary.isLoading && !summary.error && summary.data?.length === 0 ? (
            <Notice variant="info">No active classes in this School.</Notice>
          ) : null}
        </>
      ) : (
        <>
          {assignments.isLoading ? <LoadingState label="Loading assigned classes…" /> : null}
          {assignments.error ? (
            <Notice>{parseClassPulseError(assignments.error).message}</Notice>
          ) : null}
          <View className="gap-2">
            {(assignments.data ?? []).map((assignment) => {
              const isSelected = assignment.class_id === classId;
              return (
                <Pressable
                  key={assignment.id}
                  accessibilityRole="button"
                  onPress={() => setSelectedClassId(assignment.class_id)}
                >
                  <Card className={isSelected ? "border-brand-500 bg-brand-50 dark:bg-brand-900/40" : ""}>
                    <Text className="font-semibold text-ink-primary dark:text-dark-ink-primary">
                      {assignment.class?.name ?? "Class"}
                    </Text>
                    <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
                      {isSelected ? "Selected class" : "Tap to select"}
                    </Text>
                  </Card>
                </Pressable>
              );
            })}
          </View>

          {!assignments.isLoading && !assignments.error && !assignments.data?.length ? (
            <Notice variant="info">No classes are assigned to you in this School.</Notice>
          ) : null}
          {offline ? (
            <Notice>
              You appear to be offline. Attendance submission needs a connection — nothing is queued or saved.
            </Notice>
          ) : null}
          {classId && history.isLoading ? (
            <LoadingState label="Checking today’s attendance…" />
          ) : null}
          {classId && history.error ? (
            <Notice>{parseClassPulseError(history.error).message}</Notice>
          ) : null}

          {existingSession ? (
            <Card>
              <SectionTitle>{selectedAssignment?.class?.name ?? "Class"} · submitted</SectionTitle>
              <Notice variant="success">
                Attendance for today has already been submitted and is read-only.
              </Notice>
              <SessionRecords schoolId={schoolId} sessionId={existingSession.id} />
            </Card>
          ) : classId ? (
            <Card>
              <SectionTitle>{selectedAssignment?.class?.name ?? "Class"} roster</SectionTitle>
              {roster.isLoading ? <LoadingState label="Loading active roster…" /> : null}
              {roster.error ? (
                <Notice>{parseClassPulseError(roster.error).message}</Notice>
              ) : null}
              {!roster.isLoading && !roster.error && !roster.data?.length ? (
                <Notice variant="info">There are no active students in this class.</Notice>
              ) : null}
              {(roster.data ?? []).map((enrollment) => {
                const status = statusFor(statuses, enrollment.student_id);
                return (
                  <View
                    key={enrollment.id}
                    className="flex-row items-center justify-between border-t border-hairline py-2 dark:border-dark-border"
                  >
                    <Text className="flex-1 pr-3 font-medium text-ink-primary dark:text-dark-ink-primary">
                      {enrollment.student?.full_name ?? "Student"}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${enrollment.student?.full_name ?? "Student"}: ${ATTENDANCE_STATUS_META[status].label}. Tap to change status.`}
                      className={`min-w-28 rounded-lg border border-hairline px-3 py-2 dark:border-dark-border ${statusClasses[status].background}`}
                      onPress={() =>
                        setStatuses((current) => cycleStatus(current, enrollment.student_id))
                      }
                    >
                      <Text className={`text-center text-sm font-semibold ${statusClasses[status].text}`}>
                        {ATTENDANCE_STATUS_META[status].label}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
              {submit.error ? (
                <Notice>{parseClassPulseError(submit.error).message}</Notice>
              ) : null}
              {success ? (
                <Notice variant="success">
                  Saved: {success.present} present, {success.absent} absent, {success.late} late.
                </Notice>
              ) : null}
              <PrimaryButton
                label="Submit attendance"
                onPress={() => submit.mutate()}
                loading={submit.isPending}
                disabled={
                  offline ||
                  history.isLoading ||
                  !!history.error ||
                  roster.isLoading ||
                  !!roster.error ||
                  !roster.data?.length
                }
              />
            </Card>
          ) : null}
        </>
      )}

      <Card>
        <SectionTitle>Recent attendance · last {historyDays} days</SectionTitle>
        <View className="mb-3 flex-row gap-2">
          {[30, 90, 365].map((d) => (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityLabel={`Show last ${d} days`}
              onPress={() => setHistoryDays(d)}
              className={`rounded-lg border px-3 py-1.5 ${
                historyDays === d
                  ? "border-brand bg-brand-soft"
                  : "border-hairline dark:border-dark-border"
              }`}
            >
              <Text className="text-xs font-medium text-ink-secondary dark:text-dark-ink-secondary">
                {d === 365 ? "1 year" : `${d} days`}
              </Text>
            </Pressable>
          ))}
        </View>
        {history.isLoading ? <LoadingState /> : null}
        {history.error ? (
          <Notice>{parseClassPulseError(history.error).message}</Notice>
        ) : null}
        {!history.isLoading && !history.error && !history.data?.length ? (
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">No submitted sessions in this period.</Text>
        ) : null}
        {(history.data ?? []).map((session) => (
          <Pressable
            key={session.id}
            accessibilityRole="button"
            onPress={() =>
              setSelectedSessionId((current) =>
                current === session.id ? null : session.id,
              )
            }
          >
            <View className="flex-row items-center justify-between border-t border-hairline py-3 dark:border-dark-border">
              <View className="flex-1 pr-3">
                <Text className="font-medium text-ink-primary dark:text-dark-ink-primary">
                  {session.class?.name ?? "Class"}
                </Text>
                <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">{session.session_date}</Text>
              </View>
              <Text className="text-xs font-semibold text-brand-700 dark:text-brand-400">
                {selectedSessionId === session.id ? "Close" : "View"}
              </Text>
            </View>
          </Pressable>
        ))}
        {selectedHistorySession ? (
          <SessionRecords
            schoolId={schoolId}
            sessionId={selectedHistorySession.id}
          />
        ) : null}
      </Card>
    </Screen>
  );
}