import { memo, useCallback, useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FlatList, Text, View, useColorScheme } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  buildImportPlan,
  parseClassPulseError,
  parseStudentsCsv,
  qk,
  STUDENTS_CSV_TEMPLATE,
  type ImportPlanRow,
} from "@classpulse/shared";

import { Card, Heading, LoadingState, Notice, PrimaryButton } from "@/components/ui";
import { useClasses, useCurrentYear, useEnrollments, useStudents } from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";
import { getSupabaseClient } from "@/lib/supabase";

/** Import students from CSV (#73, AD-25 platform-independence): a principal
 *  on the phone imports the whole roster without touching the web app.
 *  Parse client-side with the shared module, preview via the shared
 *  buildImportPlan (same dry-run web shows), then commit through the exact
 *  write paths the students/classes screens already use — PostgREST inserts
 *  under principal RLS; no new privileged path. Re-running is idempotent. */

type Step = "upload" | "preview" | "result";

interface ImportSummary {
  classesCreated: number;
  studentsCreated: number;
  enrolled: number;
  skipped: number;
}

const CSV_MIME_TYPES = ["text/csv", "text/comma-separated-values", "application/csv"];

const STATUS_BADGE: Record<ImportPlanRow["status"], string> = {
  import: "bg-status-present-bg text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text",
  skip: "bg-subtle text-ink-secondary dark:bg-dark-elevated dark:text-dark-ink-secondary",
  error: "bg-status-absent-bg text-status-absent-text dark:bg-status-absent-dark-bg dark:text-status-absent-dark-text",
};

function actionLabel(row: ImportPlanRow): string {
  if (row.status === "skip") return "Already enrolled";
  if (row.newClass && row.newStudent) return "Create class + student";
  if (row.newStudent) return "Create student";
  return "Enroll";
}

/** One preview row. Memoized — the list can hold up to IMPORT_MAX_ROWS. */
const PlanRowCard = memo(function PlanRowCard({ row }: { row: ImportPlanRow }) {
  return (
    <View className="flex-row items-start gap-3 px-0.5 py-2">
      <Text
        className="w-8 shrink-0 pt-0.5 text-sm text-ink-muted dark:text-dark-ink-muted"
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {row.row}
      </Text>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-ink-primary dark:text-dark-ink-primary" numberOfLines={1}>
          {row.studentName || "—"}
        </Text>
        <Text className="text-[13px] text-ink-secondary dark:text-dark-ink-secondary" numberOfLines={1}>
          {row.className || "—"}
        </Text>
        {row.status === "error" && row.error ? (
          <Text className="text-[12.5px] leading-4 text-status-absent-text dark:text-status-absent-dark-text">
            {row.error}
          </Text>
        ) : null}
      </View>
      <View
        className={`mt-0.5 shrink-0 rounded-full px-2.5 py-1 ${STATUS_BADGE[row.status]}`}
      >
        <Text className="text-[11.5px] font-semibold">{actionLabel(row)}</Text>
      </View>
    </View>
  );
});

export default function ImportStudentsScreen() {
  const { schoolId } = useLocalSearchParams<{ schoolId: string }>();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const isPrincipal = useSchoolStore((state) => state.active?.role) === "principal";
  const supabase = getSupabaseClient();
  const queryClient = useQueryClient();

  // Web parity: archived classes join the preview (they error as archived).
  const classes = useClasses(schoolId, false);
  const students = useStudents(schoolId);
  const enrollments = useEnrollments(schoolId);
  const year = useCurrentYear(schoolId);

  const [step, setStep] = useState<Step>("upload");
  const [fatal, setFatal] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ReturnType<typeof parseStudentsCsv> | null>(null);

  const plan = useMemo(() => {
    if (!parsed || parsed.fatal) return null;
    return buildImportPlan(parsed, {
      classes: classes.data ?? [],
      students: students.data ?? [],
      enrollments: enrollments.data ?? [],
    });
  }, [parsed, classes.data, students.data, enrollments.data]);

  const importRows = useMemo(
    () => (plan ? plan.rows.filter((r) => r.status === "import") : []),
    [plan],
  );

  const pickFile = useCallback(async () => {
    setFatal(null);
    const result = await DocumentPicker.getDocumentAsync({
      type: CSV_MIME_TYPES,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset) return;
    try {
      // copyToCacheDirectory lands the file at a file:// URI we can read.
      const text = await new File(asset.uri).text();
      const next = parseStudentsCsv(text);
      if (next.fatal) {
        setFatal(next.fatal);
        return;
      }
      setParsed(next);
      setStep("preview");
    } catch {
      setFatal("Couldn't read the selected file. Make sure it is a .csv text file.");
    }
  }, []);

  const shareTemplate = useCallback(async () => {
    const file = new File(Paths.cache, "classpulse-students-template.csv");
    // BOM so Excel opens UTF-8 content correctly (web + report-share parity).
    await file.write(`﻿${STUDENTS_CSV_TEMPLATE}`);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: "text/csv",
        dialogTitle: "Students CSV template",
      });
    }
  }, []);

  const commit = useMutation({
    mutationFn: async (): Promise<ImportSummary> => {
      const yearId = year.data?.id;
      if (!yearId) throw new Error("No current academic year for this school — imports need one.");
      if (!plan) throw new Error("Nothing to import — pick a CSV file first.");
      setCommitError(null);

      // Name → id for existing ACTIVE classes/students (plan already errors
      // archived classes and duplicates, so import rows only hit these maps).
      const classIdByName = new Map<string, string>();
      for (const c of classes.data ?? []) {
        if (c.archived_at === null) classIdByName.set(c.name, c.id);
      }
      const studentIdByName = new Map<string, string>();
      for (const s of students.data ?? []) {
        if (s.inactive_at === null) studentIdByName.set(s.full_name, s.id);
      }

      // Phase 1 — create missing classes (same insert as the Classes screen).
      if (plan.newClassNames.length > 0) {
        const { data, error } = await supabase
          .from("classes")
          .insert(
            plan.newClassNames.map((name) => ({
              school_id: schoolId,
              academic_year_id: yearId,
              name,
            })),
          )
          .select("id, name");
        if (error) throw new Error(`No classes were created: ${parseClassPulseError(error).message}`);
        for (const c of data ?? []) classIdByName.set(c.name, c.id);
      }

      // Phase 2 — create new students (same insert as the Students screen).
      if (plan.newStudentNames.length > 0) {
        const { data, error } = await supabase
          .from("students")
          .insert(plan.newStudentNames.map((full_name) => ({ school_id: schoolId, full_name })))
          .select("id, full_name");
        if (error) {
          throw new Error(
            `Student creation failed: ${parseClassPulseError(error).message} Classes were created — re-run the import; created rows are skipped.`,
          );
        }
        for (const s of data ?? []) studentIdByName.set(s.full_name, s.id);
      }

      // Phase 3 — enrollments (same insert as Enroll; one active per year).
      const enrollmentPayloads = importRows.map((r) => {
        const classId = classIdByName.get(r.className);
        const studentId = studentIdByName.get(r.studentName);
        if (!classId || !studentId) {
          throw new Error(`Missing class or student for row ${r.row} — re-run the import.`);
        }
        return {
          school_id: schoolId,
          class_id: classId,
          student_id: studentId,
          academic_year_id: yearId,
        };
      });
      if (enrollmentPayloads.length > 0) {
        const { error } = await supabase.from("class_students").insert(enrollmentPayloads);
        if (error) {
          if (/uq_class_students_active_year/i.test(error.message)) {
            throw new Error(
              "Some students were enrolled elsewhere while the import ran. Re-run the import — already-enrolled rows are skipped.",
            );
          }
          throw new Error(
            `Enrollment failed: ${parseClassPulseError(error).message} Re-run the import to continue.`,
          );
        }
      }

      return {
        classesCreated: plan.newClassNames.length,
        studentsCreated: plan.newStudentNames.length,
        enrolled: importRows.length,
        skipped: plan.skipCount,
      };
    },
    onSuccess: (result) => {
      setSummary(result);
      setStep("result");
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).classes }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).students }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).enrollments }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance }),
      ]);
    },
    onError: (err) => {
      setCommitError(err instanceof Error ? err.message : parseClassPulseError(err).message);
      setStep("result");
    },
    onSettled: () => {
      // Refetch even on failure so a retry previews the true current state.
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).classes }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).students }),
        queryClient.invalidateQueries({ queryKey: qk.school(schoolId).enrollments }),
      ]);
    },
  });

  const reset = useCallback(() => {
    setStep("upload");
    setFatal(null);
    setParsed(null);
    setSummary(null);
    setCommitError(null);
    commit.reset();
  }, [commit]);

  const renderItem = useCallback(
    ({ item }: { item: ImportPlanRow }) => <PlanRowCard row={item} />,
    [],
  );

  const keyExtractor = useCallback((row: ImportPlanRow) => String(row.row), []);

  if (!isPrincipal) {
    return (
      <View className="flex-1 justify-center gap-3 bg-canvas px-6 dark:bg-dark-canvas">
        <Notice>Only principals can import students.</Notice>
        <PrimaryButton label="Back" variant="outline" onPress={() => router.back()} />
      </View>
    );
  }

  if (classes.isLoading || students.isLoading || enrollments.isLoading) {
    return <LoadingState label="Loading school data…" />;
  }

  return (
    <View className="flex-1 bg-canvas dark:bg-dark-canvas">
      {step === "upload" && (
        <FlatList
          data={[]}
          renderItem={() => null}
          contentContainerClassName="mx-auto w-full max-w-2xl gap-5 px-5 py-5"
          ListHeaderComponent={
            <View className="gap-5">
              <Heading
                title="Import students"
                description="One row per student — distinct class names create classes; existing students are enrolled, never duplicated."
              />
              <Card className="gap-3">
                <PrimaryButton label="Choose CSV file…" onPress={() => void pickFile()} />
                <PrimaryButton label="Share template CSV" variant="outline" onPress={() => void shareTemplate()} />
                <Text className="text-xs leading-5 text-ink-muted dark:text-dark-ink-muted">
                  The template is a two-column file: class,name. Share it to your files or email,
                  fill it in, then import it here.
                </Text>
              </Card>
              {fatal ? <Notice>{fatal}</Notice> : null}
            </View>
          }
        />
      )}

      {step === "preview" && plan && (
        <FlatList
          data={plan.rows}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          windowSize={5}
          initialNumToRender={12}
          contentContainerClassName="mx-auto w-full max-w-2xl px-5 py-5"
          style={{ backgroundColor: colorScheme === "dark" ? "#0c0a09" : "#faf9f6" }}
          ListHeaderComponent={
            <View className="gap-3 pb-2">
              <Heading title="Preview import" description="Check every row before writing anything." />
              <Text
                className="text-sm text-ink-secondary dark:text-dark-ink-secondary"
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {plan.importCount} to import · {plan.newClassNames.length} new class
                {plan.newClassNames.length === 1 ? "" : "es"} · {plan.newStudentNames.length} new
                student{plan.newStudentNames.length === 1 ? "" : "s"} · {plan.skipCount} skipped ·{" "}
                {plan.errorCount} error{plan.errorCount === 1 ? "" : "s"}
              </Text>
            </View>
          }
          ItemSeparatorComponent={() => <View className="h-px bg-hairline dark:bg-dark-border" />}
          ListFooterComponent={
            <View className="mt-4 gap-3" style={{ paddingBottom: insets.bottom }}>
              <PrimaryButton
                label={
                  commit.isPending
                    ? "Importing…"
                    : `Import ${plan.importCount} row${plan.importCount === 1 ? "" : "s"}`
                }
                disabled={commit.isPending || plan.importCount === 0}
                onPress={() => commit.mutate()}
              />
              <PrimaryButton
                label="Back"
                variant="outline"
                disabled={commit.isPending}
                onPress={reset}
              />
            </View>
          }
        />
      )}

      {step === "result" && (
        <FlatList
          data={[]}
          renderItem={() => null}
          contentContainerClassName="mx-auto w-full max-w-2xl gap-5 px-5 py-5"
          ListHeaderComponent={
            <View className="gap-5">
              <Heading title={commitError ? "Import stopped" : "Import complete"} />
              {commitError ? (
                <Notice>{commitError}</Notice>
              ) : (
                summary && (
                  <Card className="gap-3">
                    {[
                      { label: "Classes created", value: summary.classesCreated },
                      { label: "Students created", value: summary.studentsCreated },
                      { label: "Enrollments", value: summary.enrolled },
                      { label: "Skipped", value: summary.skipped },
                    ].map((tile) => (
                      <View
                        key={tile.label}
                        className="flex-row items-center justify-between border-b border-hairline pb-2 last:border-b-0 last:pb-0 dark:border-dark-border"
                      >
                        <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">{tile.label}</Text>
                        <Text
                          className="text-[15px] font-bold text-ink-primary dark:text-dark-ink-primary"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {tile.value}
                        </Text>
                      </View>
                    ))}
                  </Card>
                )
              )}
              <PrimaryButton label="Import another file" variant="outline" onPress={reset} />
              <PrimaryButton label="Done" onPress={() => router.back()} />
            </View>
          }
        />
      )}
    </View>
  );
}
