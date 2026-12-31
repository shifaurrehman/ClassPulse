import { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pressable, Text, View, useColorScheme } from "react-native";

import {
  feeInvoiceBadge,
  feeInvoiceBadgeLabel,
  formatPkr,
  monthlyPeriodKey,
  parseClassPulseError,
  qk,
  type FeeHead,
  type FeeInvoiceBadge,
  type FeePeriodType,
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
  Segment,
  TextField,
} from "@/components/ui";
import { PickerField } from "@/components/picker-field";
import {
  useClasses,
  useEnrollments,
  useFeeAssignments,
  useFeeHeads,
  useFeeInvoices,
} from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";
import { getSupabaseClient } from "@/lib/supabase";
import { shareInvoiceCsv } from "@/lib/share-csv";

/** School-side fees (F21 Phase C, #98, AD-25 parity): the principal/VP runs
 *  the whole fee workflow from the phone — structure, issuing, payment
 *  recording, defaulters — and shares the per-invoice CSV artifact to the
 *  parent from the school's own WhatsApp. Badges derive from the read-RPC
 *  (paid/partial/overdue are never stored); teachers see an honest notice
 *  (RLS denies the data anyway). */

const BADGE_COLORS: Record<FeeInvoiceBadge, string> = {
  paid: "bg-status-present-bg text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text",
  partial: "bg-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text",
  pending: "bg-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text",
  overdue: "bg-status-absent-bg text-status-absent-text dark:bg-status-absent-dark-bg dark:text-status-absent-dark-text",
  void: "bg-subtle text-ink-muted dark:bg-dark-elevated dark:text-dark-ink-muted",
};

function plusDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function FeesScreen() {
  const { schoolId } = useLocalSearchParams<{ schoolId: string }>();
  const active = useSchoolStore((state) => state.active);
  const isTeacher = active?.role === "teacher";
  const supabase = getSupabaseClient();
  const queryClient = useQueryClient();

  const classes = useClasses(schoolId, false);
  const enrollments = useEnrollments(schoolId);
  const heads = useFeeHeads(schoolId);
  const assignments = useFeeAssignments(schoolId);
  const invoices = useFeeInvoices(schoolId);

  // structure form
  const [headName, setHeadName] = useState("");
  const [headPeriod, setHeadPeriod] = useState<FeePeriodType>("monthly");
  const [headAmount, setHeadAmount] = useState("");

  // issue form
  const [periodKey, setPeriodKey] = useState(monthlyPeriodKey(new Date()));
  const [dueOn, setDueOn] = useState(plusDaysIso(7));
  const [selectedClasses, setSelectedClasses] = useState<Set<string>>(new Set());

  // invoices view + record form
  const [view, setView] = useState<"all" | "defaulters">("all");
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"cash" | "bank_transfer">("cash");
  const [pageError, setPageError] = useState<string | null>(null);

  const activeClasses = (classes.data ?? []).filter((c) => c.archived_at === null);
  const activeHeads = (heads.data ?? []).filter((h) => h.archived_at === null);

  const previewByClass = useMemo(() => {
    const studentsByClass = new Map<string, number>();
    for (const e of enrollments.data ?? []) {
      if (e.status !== "active") continue;
      studentsByClass.set(e.class_id, (studentsByClass.get(e.class_id) ?? 0) + 1);
    }
    const activeHeadIds = new Set(activeHeads.map((h) => h.id));
    const amountByClass = new Map<string, number>();
    for (const a of assignments.data ?? []) {
      if (!activeHeadIds.has(a.fee_head_id)) continue;
      amountByClass.set(a.class_id, (amountByClass.get(a.class_id) ?? 0) + Number(a.amount));
    }
    return activeClasses.map((cls) => ({
      cls,
      students: studentsByClass.get(cls.id) ?? 0,
      amount: amountByClass.get(cls.id) ?? 0,
    }));
  }, [activeClasses, enrollments.data, assignments.data, activeHeads]);

  const invalidateFees = () => {
    void queryClient.invalidateQueries({ queryKey: qk.school(schoolId).feeHeads });
    void queryClient.invalidateQueries({ queryKey: qk.school(schoolId).feeAssignments });
    void queryClient.invalidateQueries({ queryKey: qk.school(schoolId).feeInvoices() });
    void queryClient.invalidateQueries({ queryKey: ["school", schoolId, "fee-invoices"] });
  };

  const createHead = useMutation({
    mutationFn: async () => {
      const amount = Number(headAmount);
      if (!Number.isFinite(amount) || amount < 0) {
        throw new Error("Default amount must be zero or more.");
      }
      const { error } = await supabase.from("fee_heads").insert({
        school_id: schoolId,
        name: headName.trim(),
        period: headPeriod,
        default_amount: amount,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setHeadName("");
      setHeadAmount("");
      invalidateFees();
    },
    onError: (err) => setPageError(parseClassPulseError(err).message),
  });

  const assignToAll = useMutation({
    mutationFn: async (head: FeeHead) => {
      const amount = Number(head.default_amount);
      const rows = activeClasses.map((c) => ({
        school_id: schoolId,
        fee_head_id: head.id,
        class_id: c.id,
        academic_year_id: c.academic_year_id,
        amount,
      }));
      const { error } = await supabase.from("fee_assignments").upsert(rows, {
        onConflict: "fee_head_id,class_id,academic_year_id",
      });
      if (error) throw error;
    },
    onSuccess: () => invalidateFees(),
    onError: (err) => setPageError(parseClassPulseError(err).message),
  });

  const issue = useMutation({
    mutationFn: async () => {
      const classIds = previewByClass
        .filter((p) => selectedClasses.has(p.cls.id) && p.amount > 0 && p.students > 0)
        .map((p) => p.cls.id);
      if (classIds.length === 0) {
        throw new Error("Select at least one class with fees and students.");
      }
      const { error } = await supabase.rpc("issue_fee_invoices", {
        p_school_id: schoolId,
        p_period_key: periodKey.trim(),
        p_due_on: dueOn,
        p_class_ids: classIds,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setSelectedClasses(new Set());
      invalidateFees();
    },
    onError: (err) => setPageError(parseClassPulseError(err).message),
  });

  const recordPayment = useMutation({
    mutationFn: async (invoiceId: string) => {
      const value = Number(payAmount);
      if (!Number.isFinite(value) || value <= 0) {
        throw new Error("Amount must be greater than zero.");
      }
      const { error } = await supabase.rpc("record_fee_payment", {
        p_school_id: schoolId,
        p_invoice_id: invoiceId,
        p_amount: value,
        p_paid_on: new Date().toISOString().slice(0, 10),
        p_method: payMethod,
        p_note: null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setRecordingId(null);
      setPayAmount("");
      invalidateFees();
    },
    onError: (err) => setPageError(parseClassPulseError(err).message),
  });

  if (isTeacher) {
    return (
      <Screen edges={{ top: false }}>
        <Heading
          title="Fees are managed by the office"
          description="Fee records are visible to principals and vice principals only."
        />
      </Screen>
    );
  }

  if (
    classes.isLoading ||
    enrollments.isLoading ||
    heads.isLoading ||
    assignments.isLoading ||
    invoices.isLoading
  ) {
    return <LoadingState label="Loading fees…" />;
  }

  const defaulters = (invoices.data ?? []).filter((i) => i.overdue_days > 0);
  const rows = view === "defaulters" ? defaulters : (invoices.data ?? []);

  const toggleClass = (id: string) => {
    setSelectedClasses((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <Screen edges={{ top: false }}>
      <Heading
        title="Fees"
        description="Your school's own fee collection — separate from your ClassPulse subscription."
      />
      {pageError ? <Notice>{pageError}</Notice> : null}

      {/* Structure */}
      <Card>
        <SectionTitle>Fee structure</SectionTitle>
        <TextField
          label="New fee head"
          value={headName}
          onChangeText={setHeadName}
          placeholder="e.g. Monthly Tuition"
          autoCapitalize="words"
        />
        <PickerField
          label="Period"
          value={headPeriod}
          onValueChange={(v) => setHeadPeriod(v as FeePeriodType)}
          options={[
            { label: "Monthly", value: "monthly" },
            { label: "Per term", value: "term" },
            { label: "One-time", value: "one_time" },
          ]}
        />
        <TextField
          label="Default amount (PKR)"
          value={headAmount}
          onChangeText={setHeadAmount}
          placeholder="2500"
          keyboardType="numeric"
        />
        <PrimaryButton
          label="Add head"
          onPress={() => createHead.mutate()}
          loading={createHead.isPending}
          disabled={!headName.trim()}
        />

        <View className="mt-2 gap-2">
          {(heads.data ?? []).length === 0 ? (
            <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
              No fee heads yet — create the first one above.
            </Text>
          ) : (
            (heads.data ?? []).map((head) => {
              const count = (assignments.data ?? []).filter(
                (a) => a.fee_head_id === head.id,
              ).length;
              return (
                <View
                  key={head.id}
                  className="flex-row items-center justify-between gap-2 border-t border-hairline pt-2 dark:border-dark-border"
                >
                  <View className="min-w-0 flex-1">
                    <Text
                      className="text-sm font-semibold text-ink-primary dark:text-dark-ink-primary"
                      numberOfLines={1}
                    >
                      {head.name}
                      {head.archived_at ? " (archived)" : ""}
                    </Text>
                    <Text className="tabular-nums text-xs text-ink-muted dark:text-dark-ink-muted">
                      {formatPkr(head.default_amount)} · {count} class{count === 1 ? "" : "es"}
                    </Text>
                  </View>
                  {!head.archived_at && count === 0 ? (
                    <InlineAction
                      label="Assign to all classes"
                      onPress={() => assignToAll.mutate(head)}
                    />
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      </Card>

      {/* Issue */}
      <Card>
        <SectionTitle>Issue a period</SectionTitle>
        <TextField
          label="Period key"
          value={periodKey}
          onChangeText={setPeriodKey}
          placeholder="2027-01 · Term 1"
        />
        <TextField
          label="Due date (YYYY-MM-DD)"
          value={dueOn}
          onChangeText={setDueOn}
          placeholder={plusDaysIso(7)}
          keyboardType="default"
        />
        <View className="gap-1">
          {previewByClass.map((p) => {
            const disabled = p.amount === 0 || p.students === 0;
            return (
              <Pressable
                key={p.cls.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selectedClasses.has(p.cls.id), disabled }}
                disabled={disabled}
                onPress={() => toggleClass(p.cls.id)}
                className="flex-row items-center justify-between border-t border-hairline py-2 dark:border-dark-border"
              >
                <Text
                  className={`text-sm font-medium ${
                    disabled
                      ? "text-ink-muted dark:text-dark-ink-muted"
                      : "text-ink-primary dark:text-dark-ink-primary"
                  }`}
                >
                  {selectedClasses.has(p.cls.id) ? "☑" : "☐"} {p.cls.name}
                </Text>
                <Text className="tabular-nums text-xs text-ink-muted dark:text-dark-ink-muted">
                  {p.students} student{p.students === 1 ? "" : "s"} ·{" "}
                  {p.amount > 0 ? `${formatPkr(p.amount)} each` : "no fees assigned"}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <PrimaryButton
          label="Issue invoices"
          onPress={() => issue.mutate()}
          loading={issue.isPending}
        />
      </Card>

      {/* Invoices */}
      <Card>
        <SectionTitle>Invoices</SectionTitle>
        <View className="flex-row gap-2">
          <Segment
            label="All"
            active={view === "all"}
            onPress={() => setView("all")}
            accessibilityLabel="All invoices"
          />
          <Segment
            label={`Defaulters (${defaulters.length})`}
            active={view === "defaulters"}
            onPress={() => setView("defaulters")}
            accessibilityLabel="Defaulters only"
          />
        </View>

        <View className="gap-2">
          {rows.length === 0 ? (
            <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
              {view === "defaulters"
                ? "No defaulters — nothing past due and unpaid."
                : "No invoices yet — issue a period above."}
            </Text>
          ) : (
            rows.map((invoice) => {
              const badge = feeInvoiceBadge(invoice);
              const balance = Math.max(
                Number(invoice.amount) - Number(invoice.paid_amount),
                0,
              );
              return (
                <View key={invoice.id} className="gap-1.5 border-t border-hairline pt-2.5 dark:border-dark-border">
                  <View className="flex-row items-start justify-between gap-2">
                    <View className="min-w-0 flex-1">
                      <Text
                        className="text-sm font-semibold text-ink-primary dark:text-dark-ink-primary"
                        numberOfLines={1}
                      >
                        {invoice.student_name}
                      </Text>
                      <Text
                        className="tabular-nums text-xs text-ink-muted dark:text-dark-ink-muted"
                        numberOfLines={1}
                      >
                        {invoice.class_name ?? "—"} · {invoice.period_key} · due {invoice.due_on}
                      </Text>
                    </View>
                    <View className={`rounded-full px-2.5 py-1 ${BADGE_COLORS[badge]}`}>
                      <Text className="text-[11px] font-semibold">
                        {feeInvoiceBadgeLabel(badge)}
                        {badge === "overdue" ? ` · ${invoice.overdue_days}d` : ""}
                      </Text>
                    </View>
                  </View>
                  <Text className="tabular-nums text-xs text-ink-secondary dark:text-dark-ink-secondary">
                    {formatPkr(Number(invoice.paid_amount))} paid of{" "}
                    {formatPkr(Number(invoice.amount))} · {formatPkr(balance)} balance
                  </Text>
                  <View className="flex-row gap-4">
                    {invoice.status === "pending" && balance > 0 ? (
                      <InlineAction
                        label="Record payment"
                        onPress={() => {
                          setPayAmount(String(balance));
                          setRecordingId(recordingId === invoice.id ? null : invoice.id);
                        }}
                      />
                    ) : null}
                    <InlineAction
                      label="Share invoice"
                      onPress={() => void shareInvoiceCsv(invoice, active?.schoolName ?? "")}
                    />
                  </View>

                  {recordingId === invoice.id ? (
                    <View className="mt-1 gap-2 rounded-xl border border-hairline p-2.5 dark:border-dark-border">
                      <TextField
                        label="Amount (PKR)"
                        value={payAmount}
                        onChangeText={setPayAmount}
                        keyboardType="numeric"
                      />
                      <PickerField
                        label="Method"
                        value={payMethod}
                        onValueChange={(v) => setPayMethod(v as "cash" | "bank_transfer")}
                        options={[
                          { label: "Cash", value: "cash" },
                          { label: "Bank transfer", value: "bank_transfer" },
                        ]}
                      />
                      <PrimaryButton
                        label="Record payment"
                        onPress={() => recordPayment.mutate(invoice.id)}
                        loading={recordPayment.isPending}
                      />
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      </Card>
    </Screen>
  );
}
