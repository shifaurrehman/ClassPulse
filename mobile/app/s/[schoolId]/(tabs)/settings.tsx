import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pressable, Text, View } from "react-native";

import {
  BILLING_CYCLES,
  formatPkr,
  newPasswordSchema,
  displayNameSchema,
  parseClassPulseError,
  paymentReference,
  planPrice,
  PLAN_PRESETS,
  qk,
  roleLabel,
  SUPPORT_EMAIL,
  SUPPORT_RESPONSE_TARGET,
  TIMEZONES,
  type BillingCycle,
  type BillingState,
  type DisplayNameInput,
  type NewPasswordInput,
  type Role,
  type SchoolInvoice,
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
import { ConfirmDialog } from "@/components/dialog";
import { PickerField } from "@/components/picker-field";
import { useBillingStatus, useInvoices } from "@/lib/api";
import { getPaymentDetails } from "@/lib/payment-config";
import { getSupportWhatsApp, openSupportUrl, whatsappLink } from "@/lib/support-config";
import { useAuth } from "@/lib/auth-context";
import { useSchoolStore } from "@/lib/school-store";
import { useSchoolId } from "@/lib/use-school-id";
import { getSupabaseClient } from "@/lib/supabase";

const STATE_BADGE: Record<BillingState, { label: string; className: string } | undefined> = {
  trialing: {
    label: "Trial",
    className:
      "bg-status-present-bg text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text",
  },
  active: {
    label: "Active",
    className:
      "bg-status-present-bg text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text",
  },
  trial_grace: {
    label: "Trial ending",
    className:
      "bg-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text",
  },
  past_due: {
    label: "Payment due",
    className:
      "bg-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text",
  },
  blocked: {
    label: "Blocked",
    className:
      "bg-status-absent-bg text-status-absent-text dark:bg-status-absent-dark-bg dark:text-status-absent-dark-text",
  },
  canceled: {
    label: "Canceled",
    className:
      "bg-status-absent-bg text-status-absent-text dark:bg-status-absent-dark-bg dark:text-status-absent-dark-text",
  },
  none: undefined,
};

const INVOICE_BADGE: Record<SchoolInvoice["status"], string> = {
  paid: "bg-status-present-bg text-status-present-text dark:bg-status-present-dark-bg dark:text-status-present-dark-text",
  pending: "bg-status-pending-bg text-status-pending-text dark:bg-status-pending-dark-bg dark:text-status-pending-dark-text",
  void: "bg-status-absent-bg text-status-absent-text dark:bg-status-absent-dark-bg dark:text-status-absent-dark-text",
};

function countdownLine(status: NonNullable<ReturnType<typeof useBillingStatus>["data"]>): string {
  const days = status.days_remaining;
  switch (status.state) {
    case "trialing":
      return days !== null ? `Trial — ${days} day${days === 1 ? "" : "s"} left` : "Trial";
    case "trial_grace":
      return days !== null
        ? `Trial ended — blocked in ${days} day${days === 1 ? "" : "s"} unless a plan is selected`
        : "Trial ended";
    case "active":
      return days !== null
        ? `Paid through ${status.period_end} (${days} day${days === 1 ? "" : "s"})`
        : "Active";
    case "past_due":
      return days !== null
        ? `Payment overdue — blocked in ${days} day${days === 1 ? "" : "s"}`
        : "Payment overdue";
    case "blocked":
      return "Attendance submission blocked — payment pending";
    default:
      return "";
  }
}

function AccountSection() {
  const { session } = useAuth();
  const supabase = getSupabaseClient();
  const initialName = (session?.user.user_metadata?.display_name as string | undefined) ?? "";

  const nameForm = useForm<DisplayNameInput>({
    resolver: zodResolver(displayNameSchema),
    defaultValues: { display_name: initialName },
  });
  const passwordForm = useForm<NewPasswordInput>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });

  const saveName = useMutation({
    mutationFn: async (values: DisplayNameInput) => {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: values.display_name.trim() })
        .eq("id", session!.user.id);
      if (error) throw error;
    },
  });

  const savePassword = useMutation({
    mutationFn: async (values: NewPasswordInput) => {
      const { error } = await supabase.auth.updateUser({ password: values.password });
      if (error) throw error;
    },
  });

  return (
    <Card>
      <SectionTitle>Account</SectionTitle>
      <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
        Your personal sign-in details.
      </Text>
      <Controller
        control={nameForm.control}
        name="display_name"
        render={({ field, fieldState }) => (
          <TextField
            label="Display name"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            autoCapitalize="words"
            error={fieldState.error?.message}
          />
        )}
      />
      {saveName.error ? <Notice>{parseClassPulseError(saveName.error).message}</Notice> : null}
      {saveName.isSuccess ? (
        <Notice variant="success">Display name saved.</Notice>
      ) : null}
      <PrimaryButton
        label={saveName.isPending ? "Saving…" : "Save display name"}
        onPress={nameForm.handleSubmit((values) => saveName.mutate(values))}
        loading={saveName.isPending}
      />

      <Controller
        control={passwordForm.control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            label="New password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            secureTextEntry
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={passwordForm.control}
        name="confirm"
        render={({ field, fieldState }) => (
          <TextField
            label="Confirm new password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            secureTextEntry
            error={fieldState.error?.message}
          />
        )}
      />
      {savePassword.error ? (
        <Notice>{parseClassPulseError(savePassword.error).message}</Notice>
      ) : null}
      {savePassword.isSuccess ? (
        <Notice variant="success">Password updated.</Notice>
      ) : null}
      <PrimaryButton
        label={savePassword.isPending ? "Updating…" : "Update password"}
        onPress={passwordForm.handleSubmit((values) => savePassword.mutate(values))}
        loading={savePassword.isPending}
      />
    </Card>
  );
}

function SchoolSection({ schoolId, role }: { schoolId: string; role: Role }) {
  const active = useSchoolStore((state) => state.active);
  const setActive = useSchoolStore((state) => state.setActive);
  const supabase = getSupabaseClient();
  const queryClient = useQueryClient();
  const isPrincipal = role === "principal";
  const [schoolName, setSchoolName] = useState(active?.schoolName ?? "");
  const [timezone, setTimezone] = useState(active?.timezone ?? "UTC");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const { error: updateError } = await supabase
        .from("schools")
        .update({ name: schoolName.trim(), timezone })
        .eq("id", schoolId);
      if (updateError) throw updateError;
    },
    onSuccess: () => {
      // AD-21: the timezone redefines the school-local today (AR-08) — clear
      // the whole School subtree, refresh the Schools list, and re-set the
      // workspace so today re-derives immediately.
      queryClient.removeQueries({ queryKey: qk.schoolTree });
      queryClient.invalidateQueries({ queryKey: qk.schools });
      setActive({
        schoolId,
        schoolName: schoolName.trim(),
        role,
        timezone,
      });
      setConfirmOpen(false);
      setError(null);
    },
    onError: (err) => setError(parseClassPulseError(err).message),
  });

  return (
    <Card>
      <SectionTitle>School</SectionTitle>
      {isPrincipal ? (
        <>
          <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
            Name and timezone for this School. The timezone defines the school-local
            today for attendance (AR-08).
          </Text>
          <TextField
            label="School name"
            value={schoolName}
            onChangeText={setSchoolName}
            autoCapitalize="words"
          />
          <PickerField
            label="Timezone"
            value={timezone}
            onValueChange={setTimezone}
            options={TIMEZONES.map((tz) => ({ value: tz, label: tz }))}
          />
          {error ? <Notice>{error}</Notice> : null}
          <PrimaryButton
            label="Save school changes"
            onPress={() => setConfirmOpen(true)}
            disabled={!schoolName.trim()}
          />
        </>
      ) : (
        <>
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
            Only principals can change school settings.
          </Text>
          <Text className="text-sm font-medium text-ink-primary dark:text-dark-ink-primary">
            {active?.schoolName ?? "School"}
          </Text>
          <Text className="text-xs tabular-nums text-ink-muted dark:text-dark-ink-muted">
            {active?.timezone ?? "UTC"}
          </Text>
        </>
      )}

      <ConfirmDialog
        visible={confirmOpen}
        title="Change School settings?"
        description={
          timezone !== active?.timezone
            ? "Changing the timezone redefines the school-local today for attendance (AR-08). Existing sessions stay attributed to their original dates."
            : "The name change applies immediately."
        }
        confirmLabel="Save"
        busy={save.isPending}
        onConfirm={() => save.mutate()}
        onClose={() => setConfirmOpen(false)}
      />
    </Card>
  );
}

function BillingSection({ schoolId, isPrincipal }: { schoolId: string; isPrincipal: boolean }) {
  const status = useBillingStatus(schoolId);
  const invoices = useInvoices(schoolId);
  const supabase = getSupabaseClient();
  const queryClient = useQueryClient();
  const paymentDetails = getPaymentDetails();
  const [seats, setSeats] = useState<number | null>(null);
  const [customSeats, setCustomSeats] = useState("");
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [error, setError] = useState<string | null>(null);

  const effectiveSeats =
    seats ?? status.data?.seats ?? PLAN_PRESETS[0].seats;

  const selectPlan = useMutation({
    mutationFn: async () => {
      const { error: rpcError } = await supabase.rpc("select_school_plan", {
        p_school_id: schoolId,
        p_seats: effectiveSeats,
        p_billing_cycle: cycle,
      });
      if (rpcError) throw rpcError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).billing });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).invoices });
      setSeats(null);
      setCustomSeats("");
      setError(null);
    },
    onError: (err) => setError(parseClassPulseError(err).message),
  });

  if (status.isLoading) {
    return (
      <Card>
        <SectionTitle>Billing</SectionTitle>
        <LoadingState label="Loading billing status…" />
      </Card>
    );
  }

  const s = status.data;
  if (!s) {
    return (
      <Card>
        <SectionTitle>Billing</SectionTitle>
        <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
          Billing status is unavailable right now.
        </Text>
      </Card>
    );
  }
  const badge = STATE_BADGE[s.state];
  const invoice = s.current_invoice;

  return (
    <Card>
      <SectionTitle>Billing</SectionTitle>
      <Text className="text-sm text-ink-muted dark:text-dark-ink-muted">
        PKR 10 per student per month · annual bills 10 months for 12 · manual bank/cash collection.
      </Text>
      <View className="flex-row items-center justify-between gap-3 border-t border-hairline pt-3 dark:border-dark-border">
        <View className="flex-1">
          <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
            {countdownLine(s)}
          </Text>
          {invoice ? (
            <Text className="text-xs tabular-nums text-ink-muted dark:text-dark-ink-muted">
              Invoice {formatPkr(invoice.amount)} · due {invoice.due_date} · {invoice.status}
            </Text>
          ) : null}
        </View>
        {badge ? (
          <Text className={`rounded-md px-2 py-1 text-xs font-semibold ${badge.className}`}>
            {badge.label}
          </Text>
        ) : null}
      </View>

      {/* How to pay (issue #53) — manual collection made self-explanatory.
          Bank details come from EXPO_PUBLIC_* env (never hardcoded per
          school); the reference matches the operator's reconciliation
          report (scripts/billing/pending.sh). */}
      {invoice ? (
        <View className="gap-1 rounded-lg bg-surface p-3 dark:bg-dark-surface">
          <Text className="text-xs font-semibold text-ink-primary dark:text-dark-ink-primary">
            How to pay
          </Text>
          {paymentDetails ? (
            <>
              <Text className="text-xs text-ink-secondary dark:text-dark-ink-secondary">
                {paymentDetails.bank} · {paymentDetails.title}
              </Text>
              <Text className="text-xs font-semibold tabular-nums text-ink-primary dark:text-dark-ink-primary">
                {paymentDetails.account}
              </Text>
            </>
          ) : (
            <Text className="text-xs text-ink-secondary dark:text-dark-ink-secondary">
              Your ClassPulse contact will share bank details during onboarding.
            </Text>
          )}
          <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
            Transfer reference:{" "}
            <Text className="font-semibold tabular-nums text-ink-primary dark:text-dark-ink-primary">
              {paymentReference(schoolId, invoice.id)}
            </Text>
          </Text>
          <Text className="text-xs leading-relaxed text-ink-muted dark:text-dark-ink-muted">
            After paying, WhatsApp the payment receipt to your ClassPulse contact — payments
            are recorded within 24 hours and your school unblocks instantly.
          </Text>
        </View>
      ) : null}

      {isPrincipal ? (
        <>
          <View className="flex-row flex-wrap gap-2">
            {PLAN_PRESETS.map((preset) => (
              <Pressable
                key={preset.id}
                accessibilityRole="button"
                accessibilityLabel={`${preset.name} — ${preset.seats} students`}
                onPress={() => {
                  setSeats(preset.seats);
                  setCustomSeats("");
                }}
                className={`rounded-lg border px-3 py-1.5 ${
                  seats === preset.seats
                    ? "border-brand bg-brand-soft"
                    : "border-hairline dark:border-dark-border"
                }`}
              >
                <Text
                  className={`text-xs font-medium ${
                    seats === preset.seats
                      ? "text-brand-700 dark:text-brand-400"
                      : "text-ink-secondary dark:text-dark-ink-secondary"
                  }`}
                >
                  {preset.name} · {preset.seats}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextField
            label="Custom students (1–5000)"
            value={customSeats}
            onChangeText={(value) => {
              setCustomSeats(value);
              setSeats(Number(value) > 0 ? Number(value) : null);
            }}
            keyboardType="numeric"
            placeholder={String(PLAN_PRESETS[0].seats)}
          />
          <PickerField
            label="Billing cycle"
            value={cycle}
            onValueChange={(value) => setCycle(value)}
            options={BILLING_CYCLES.map((value) => ({
              value,
              label: value === "monthly" ? "Monthly" : "Annual — 2 months free",
            }))}
          />
          <Text className="text-sm tabular-nums font-semibold text-ink-primary dark:text-dark-ink-primary">
            {formatPkr(planPrice(effectiveSeats, cycle))} per {cycle} period
          </Text>
          {error ? <Notice>{error}</Notice> : null}
          <PrimaryButton
            label={selectPlan.isPending ? "Saving plan…" : "Confirm plan"}
            onPress={() => selectPlan.mutate()}
            loading={selectPlan.isPending}
            disabled={selectPlan.isPending || !effectiveSeats}
          />
          <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
            An invoice for the new period is issued pending payment.
          </Text>
        </>
      ) : (
        <Text className="text-xs text-ink-muted dark:text-dark-ink-muted">
          Only principals can change the plan. The Principal can review billing here too.
        </Text>
      )}

      {invoices.isLoading ? (
        <LoadingState label="Loading invoices…" />
      ) : (invoices.data ?? []).length === 0 ? (
        <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">No invoices yet.</Text>
      ) : (
        <View className="gap-1">
          {(invoices.data ?? []).map((row) => (
            <View
              key={row.id}
              className="flex-row items-center justify-between gap-3 border-t border-hairline py-2 dark:border-dark-border"
            >
              <View className="flex-1">
                <Text className="tabular-nums text-sm font-medium text-ink-primary dark:text-dark-ink-primary">
                  {formatPkr(row.amount)} · {row.seats} students
                </Text>
                <Text className="text-xs tabular-nums text-ink-muted dark:text-dark-ink-muted">
                  {row.period_start} → {row.period_end} · due {row.due_date}
                </Text>
              </View>
              <Text
                className={`rounded-md px-2 py-1 text-xs font-semibold capitalize ${INVOICE_BADGE[row.status]}`}
              >
                {row.status}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

/** Support (#49): the channel a principal can be told about — WhatsApp
 *  deep-link + feedback email + the response expectation (web parity).
 *  While the operator number is unset the card stays honest: email only,
 *  no published response target. */
function SupportSection() {
  const whatsapp = getSupportWhatsApp();
  return (
    <Card>
      <SectionTitle>Support</SectionTitle>
      <Text className="text-sm text-ink-secondary dark:text-dark-ink-secondary">
        {whatsapp
          ? `WhatsApp replies ${SUPPORT_RESPONSE_TARGET}.`
          : "Questions, receipts, and feedback."}
      </Text>
      {whatsapp ? (
        <PrimaryButton
          label="WhatsApp us"
          onPress={() =>
            void openSupportUrl(
              whatsappLink(whatsapp, "Hello ClassPulse — I need help with"),
            )
          }
        />
      ) : (
        <Text className="text-xs leading-5 text-ink-muted dark:text-dark-ink-muted">
          WhatsApp support is being set up — until it&rsquo;s live, email us and we&rsquo;ll
          reply as soon as we can.
        </Text>
      )}
      <InlineAction
        label={`Email ${SUPPORT_EMAIL}`}
        onPress={() =>
          void openSupportUrl(
            `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("ClassPulse support")}`,
          )
        }
      />
    </Card>
  );
}

/** Settings (F19, AD-25 parity): Account + School profile + Billing for
 *  every role (school writes + plan selection principal-only — AD-21/AD-24
 *  semantics as on web; appearance follows the system theme — AD-25 cut). */
export default function SettingsScreen() {
  const schoolId = useSchoolId();
  const active = useSchoolStore((state) => state.active);
  const role = active?.role ?? "teacher";
  const isPrincipal = role === "principal";

  return (
    <Screen edges={{ top: false, bottom: false }}>
      <WorkspaceHeader />
      <Heading
        title="Settings"
        description={`Manage your account and the ${roleLabel(role)} workspace configuration.`}
      />
      <AccountSection />
      <SchoolSection schoolId={schoolId} role={role} />
      <BillingSection schoolId={schoolId} isPrincipal={isPrincipal} />
      <SupportSection />
    </Screen>
  );
}