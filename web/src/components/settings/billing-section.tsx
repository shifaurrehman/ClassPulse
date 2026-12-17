"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  formatPkr,
  parseClassPulseError,
  paymentReference,
  planPrice,
  PLAN_PRESETS,
  qk,
  type BillingCycle,
  type BillingState,
  type Role,
  type SchoolBillingStatus,
  type SchoolInvoice,
} from "@classpulse/shared";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useBillingStatus, useInvoices } from "@/lib/api";
import { getPaymentDetails } from "@/lib/payment-config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** Design-system status pairs: emerald / amber / red. */
const STATE_BADGE: Record<BillingState, { label: string; className: string } | undefined> = {
  trialing: { label: "Trial", className: "bg-status-present-bg text-status-present-text" },
  active: { label: "Active", className: "bg-status-present-bg text-status-present-text" },
  trial_grace: { label: "Trial ending", className: "bg-status-late-bg text-status-late-text" },
  past_due: { label: "Payment due", className: "bg-status-late-bg text-status-late-text" },
  blocked: { label: "Blocked", className: "bg-status-absent-bg text-status-absent-text" },
  canceled: { label: "Canceled", className: "bg-status-absent-bg text-status-absent-text" },
  none: undefined,
};

const INVOICE_BADGE = {
  paid: { label: "Paid", className: "bg-status-present-bg text-status-present-text" },
  pending: { label: "Pending", className: "bg-status-late-bg text-status-late-text" },
  void: { label: "Void", className: "bg-status-absent-bg text-status-absent-text" },
} as const;

function countdownLine(status: SchoolBillingStatus): string {
  const days = status.days_remaining;
  switch (status.state) {
    case "trialing":
      return days !== null ? `Trial — ${days} day${days === 1 ? "" : "s"} left` : "Trial";
    case "trial_grace":
      return days !== null
        ? `Trial ended — blocked in ${days} day${days === 1 ? "" : "s"} unless a plan is selected`
        : "Trial ended";
    case "active":
      return days !== null ? `Paid through ${status.period_end} (${days} day${days === 1 ? "" : "s"})` : "Active";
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

/** Settings → Billing (AD-24 / F20). Status for everyone; plan writes principal-only. */
export function BillingSection({ schoolId, role }: { schoolId: string; role: Role }) {
  const status = useBillingStatus(schoolId);
  const invoices = useInvoices(schoolId);
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();
  const isPrincipal = role === "principal";

  const [seats, setSeats] = useState<number | null>(null);
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [copiedReference, setCopiedReference] = useState(false);
  const paymentDetails = getPaymentDetails();
  const effectiveSeats = seats ?? status.data?.seats ?? PLAN_PRESETS[0].seats;

  const selectPlan = useMutation({
    mutationFn: async (payload: { seats: number; billing_cycle: BillingCycle }) => {
      const { error } = await supabase.rpc("select_school_plan", {
        p_school_id: schoolId,
        p_seats: payload.seats,
        p_billing_cycle: payload.billing_cycle,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).billing });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).invoices });
      setSeats(null);
      toast.success("Plan updated. An invoice for the new period is pending payment.");
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  const s = status.data;
  const badge = s ? STATE_BADGE[s.state] : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Billing</CardTitle>
        <CardDescription>
          PKR 10 per student per month · annual bills 10 months for 12 · manual bank/cash collection.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {status.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading billing status…</p>
        ) : !s || s.state === "none" ? (
          <p className="text-sm text-muted-foreground">No subscription found for this School.</p>
        ) : (
          <>
            {/* Status */}
            <div className="flex flex-wrap items-center gap-3">
              {badge ? (
                <span className={`rounded-md px-2 py-1 text-xs font-semibold ${badge.className}`}>
                  {badge.label}
                </span>
              ) : null}
              <span className="text-sm text-muted-foreground tabular-nums">{countdownLine(s)}</span>
              {s.seats !== null ? (
                <span className="ml-auto text-xs text-muted-foreground">
                  Plan: {s.seats} seats · {s.billing_cycle === "annual" ? "Annual" : "Monthly"}
                </span>
              ) : null}
            </div>

            {/* Current invoice */}
            {s.current_invoice ? (
              <div className="rounded-lg border border-line bg-subtle p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-ink-secondary">
                    Current period {s.current_invoice.period_start} → {s.current_invoice.period_end}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatPkr(Number(s.current_invoice.amount))}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                  <span>Due {s.current_invoice.due_date}</span>
                  <span>{INVOICE_BADGE[s.current_invoice.status].label}</span>
                </div>

                {/* How to pay (issue #53) — manual collection made
                    self-explanatory: bank details from env (never hardcoded
                    per school), a reconciliation reference derived from the
                    invoice, and the proof-of-payment path. */}
                <div className="mt-3 border-t border-line pt-3">
                  <p className="text-[13px] font-semibold text-ink-primary">How to pay</p>
                  {paymentDetails ? (
                    <>
                      <p className="mt-1 text-xs text-ink-secondary">
                        {paymentDetails.bank} · {paymentDetails.title}
                      </p>
                      <p className="tabular text-xs font-semibold text-ink-primary">
                        {paymentDetails.account}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-xs text-ink-secondary">
                      Your ClassPulse contact will share bank details during onboarding.
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-ink-muted">Transfer reference:</span>
                    <code className="tabular rounded-md border border-line bg-surface px-2 py-0.5 text-xs font-semibold text-ink-primary">
                      {paymentReference(schoolId, s.current_invoice.id)}
                    </code>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-6 shrink-0 gap-1 rounded-md px-2 text-[11px] font-medium"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            paymentReference(schoolId, s.current_invoice!.id),
                          );
                          setCopiedReference(true);
                          setTimeout(() => setCopiedReference(false), 2000);
                        } catch {
                          toast.error("Couldn't copy — select the reference manually.");
                        }
                      }}
                    >
                      {copiedReference ? (
                        <CheckIcon aria-hidden="true" className="size-3 text-status-present-text" />
                      ) : (
                        <CopyIcon aria-hidden="true" className="size-3" />
                      )}
                      {copiedReference ? "Copied" : "Copy"}
                    </Button>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                    After paying, WhatsApp the transfer receipt to your ClassPulse contact —
                    payments are recorded within 24 hours and your school unblocks instantly.
                  </p>
                </div>
              </div>
            ) : null}

            {/* Plan picker — principals only (RPC re-checks) */}
            {isPrincipal ? (
              <div className="space-y-3 rounded-lg border border-line p-3">
                <div className="text-sm font-medium">
                  {s.state === "trialing" ? "Choose a plan" : "Change plan"}
                </div>
                <div className="flex flex-wrap gap-2">
                  {PLAN_PRESETS.map((preset) => (
                    <Button
                      key={preset.id}
                      type="button"
                      size="sm"
                      variant={effectiveSeats === preset.seats ? "default" : "outline"}
                      onClick={() => setSeats(preset.seats)}
                    >
                      {preset.name} · ≤{preset.seats}
                    </Button>
                  ))}
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="billing-seats">Custom students</Label>
                    <Input
                      id="billing-seats"
                      type="number"
                      min={1}
                      max={5000}
                      className="w-28 tabular-nums"
                      value={effectiveSeats}
                      onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 1))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Billing cycle</Label>
                    <Select value={cycle} onValueChange={(v) => setCycle(v as BillingCycle)}>
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="annual">Annual (2 months free)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="ml-auto text-right">
                    <div className="text-xs text-muted-foreground">Price per cycle</div>
                    <div className="font-semibold tabular-nums">
                      {formatPkr(planPrice(effectiveSeats, cycle))}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    Selecting starts a new period today and issues a pending invoice (due in{" "}
                    {s.grace_days} days). Switching replaces an unpaid period; paid periods are
                    final. Subject to the{" "}
                    <Link
                      href="/terms"
                      className="font-medium text-brand-text hover:underline"
                    >
                      Terms of service
                    </Link>
                    .
                  </p>
                  <Button
                    size="sm"
                    disabled={selectPlan.isPending}
                    onClick={() => selectPlan.mutate({ seats: effectiveSeats, billing_cycle: cycle })}
                  >
                    {selectPlan.isPending ? "Saving…" : "Confirm plan"}
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Plan changes are made by the Principal. Contact your school&apos;s Principal about billing.
              </p>
            )}

            {/* Invoices */}
            <div>
              <div className="mb-2 text-sm font-medium">Invoices</div>
              {invoices.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : (invoices.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No invoices yet — they appear when a plan is selected.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Period</TableHead>
                      <TableHead>Cycle</TableHead>
                      <TableHead>Seats</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Due</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(invoices.data ?? []).map((inv: SchoolInvoice) => (
                      <TableRow key={inv.id}>
                        <TableCell className="tabular-nums">
                          {inv.period_start} → {inv.period_end}
                        </TableCell>
                        <TableCell>{inv.billing_cycle === "annual" ? "Annual" : "Monthly"}</TableCell>
                        <TableCell className="tabular-nums">{inv.seats}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPkr(Number(inv.amount))}
                        </TableCell>
                        <TableCell className="tabular-nums">{inv.due_date}</TableCell>
                        <TableCell>
                          <span
                            className={`rounded-md px-2 py-0.5 text-xs font-semibold ${INVOICE_BADGE[inv.status].className}`}
                          >
                            {INVOICE_BADGE[inv.status].label}
                          </span>
                          {inv.paid_at ? (
                            <span className="ml-2 text-xs text-muted-foreground">
                              paid {inv.paid_at.slice(0, 10)}
                              {inv.payment_method ? ` · ${inv.payment_method.replace("_", " ")}` : ""}
                            </span>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
