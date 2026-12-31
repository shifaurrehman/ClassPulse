"use client";

import { useMemo, useState } from "react";
import { HandCoinsIcon } from "lucide-react";

import {
  feeInvoiceBadge,
  feeInvoiceBadgeLabel,
  formatPkr,
  type FeeInvoiceBadge,
  type FeeInvoiceRead,
  type SchoolClass,
} from "@classpulse/shared";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { useFeeInvoices } from "@/lib/api";
import {
  feeInvoiceArtifact,
  parseClassPulseError,
} from "@classpulse/shared";

// Lazily imported on click: lib/export pulls jspdf (~450KB) for the PDF path —
// never bundle it into the fees route. Matches report-toolbar's pattern.

import { RecordPaymentDialog } from "./record-payment-dialog";

/** Fees → invoices & defaulters (F21, #97). Everything derived renders from
 *  the canonical read-RPC: badge, balance, and overdue days are computed,
 *  never stored (AD-28). Defaulters is the same read filtered to
 *  overdue_days > 0 — a report row, never a block. */

const BADGE_CLASS: Record<FeeInvoiceBadge, string> = {
  paid: "bg-status-present-bg text-status-present-text",
  partial: "bg-status-pending-bg text-status-pending-text",
  pending: "bg-status-pending-bg text-status-pending-text",
  overdue: "bg-status-absent-bg text-status-absent-text",
  void: "border-line bg-subtle text-ink-muted",
};

function badgeText(invoice: FeeInvoiceRead): string {
  const badge = feeInvoiceBadge(invoice);
  if (badge === "overdue") {
    return `${feeInvoiceBadgeLabel(badge)} · ${invoice.overdue_days}d`;
  }
  return feeInvoiceBadgeLabel(badge);
}

export function FeesInvoicesCard({
  schoolId,
  schoolName,
  classes,
  canRecord,
}: {
  schoolId: string;
  schoolName: string;
  classes: SchoolClass[];
  canRecord: boolean;
}) {
  const [view, setView] = useState<"all" | "defaulters">("all");
  const [periodFilter, setPeriodFilter] = useState<string>("__all");
  const [classFilter, setClassFilter] = useState<string>("__all");
  const [recording, setRecording] = useState<FeeInvoiceRead | null>(null);

  const invoices = useFeeInvoices(schoolId, {
    periodKey: periodFilter === "__all" ? undefined : periodFilter,
    classId: classFilter === "__all" ? undefined : classFilter,
  });

  const periodKeys = useMemo(
    () => [...new Set((invoices.data ?? []).map((i) => i.period_key))].sort().reverse(),
    [invoices.data],
  );
  const defaulters = (invoices.data ?? []).filter((i) => i.overdue_days > 0);
  const rows = view === "defaulters" ? defaulters : (invoices.data ?? []);
  const outstanding = rows.reduce(
    (sum, i) => sum + Math.max(Number(i.amount) - Number(i.paid_amount), 0),
    0,
  );

  return (
    <Card className="[--card-spacing:0px]">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5.5 pt-4.5 pb-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-subtle text-brand-text">
          <HandCoinsIcon aria-hidden="true" className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink-primary">
            Invoices {view === "defaulters" ? "· defaulters" : ""}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            <span className="tabular font-semibold text-ink-primary">{rows.length}</span> shown ·{" "}
            <span className="tabular">{formatPkr(outstanding)}</span> outstanding
            {view === "all" && defaulters.length > 0 ? (
              <>
                {" "}
                · <span className="tabular font-semibold text-status-absent-text">{defaulters.length}</span>{" "}
                overdue
              </>
            ) : null}
          </p>
        </div>
        {/* Reports-suite styling: segmented All | Defaulters */}
        <div
          className="flex rounded-lg border border-line bg-subtle p-0.5"
          role="tablist"
          aria-label="Invoice views"
        >
          {(["all", "defaulters"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                view === v
                  ? "bg-surface text-ink-primary shadow-card"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              {v === "all" ? "All" : "Defaulters"}
            </button>
          ))}
        </div>
      </div>

      <div className="px-5.5 pt-4">
        <div className="flex flex-wrap gap-3">
          <Select value={periodFilter} onValueChange={setPeriodFilter}>
            <SelectTrigger className="h-9 w-[170px]">
              <SelectValue placeholder="All periods" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">All periods</SelectItem>
              {periodKeys.map((k) => (
                <SelectItem key={k} value={k}>
                  {k}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger className="h-9 w-[170px]">
              <SelectValue placeholder="All classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">All classes</SelectItem>
              {classes
                .filter((c) => c.archived_at === null)
                .map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="px-5.5 py-4">
        {invoices.isLoading ? (
          <p className="px-1 py-6 text-center text-[13px] text-ink-secondary">Loading invoices…</p>
        ) : invoices.error ? (
          <p className="rounded-lg bg-status-absent-bg px-3 py-2 text-[13px] font-medium text-status-absent-text">
            {parseClassPulseError(invoices.error).message}
          </p>
        ) : rows.length === 0 ? (
          <p className="rounded-lg border border-line bg-subtle px-3 py-4 text-center text-[13px] text-ink-secondary">
            {view === "defaulters"
              ? "No defaulters — nothing past due and unpaid."
              : "No invoices yet — issue a period above."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Due</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-0">Share</TableHead>
                  {canRecord ? <TableHead className="w-0" /> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((invoice) => {
                  const badge = feeInvoiceBadge(invoice);
                  return (
                    <TableRow key={invoice.id}>
                      <TableCell className="font-medium text-ink-primary">
                        {invoice.student_name}
                      </TableCell>
                      <TableCell className="text-ink-secondary">
                        {invoice.class_name ?? "—"}
                      </TableCell>
                      <TableCell className="tabular text-ink-secondary">
                        {invoice.period_key}
                      </TableCell>
                      <TableCell className="tabular text-right font-medium text-ink-primary">
                        {formatPkr(Number(invoice.amount))}
                      </TableCell>
                      <TableCell className="tabular text-right text-ink-secondary">
                        {formatPkr(Number(invoice.paid_amount))}
                      </TableCell>
                      <TableCell className="tabular text-right text-ink-secondary">
                        {invoice.due_on}
                      </TableCell>
                      <TableCell>
                        <Badge className={BADGE_CLASS[badge]}>{badgeText(invoice)}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11.5px]"
                            onClick={() => {
                              const artifact = feeInvoiceArtifact(invoice, schoolName);
                              void import("@/lib/export").then((m) => m.downloadCsv(
                                artifact.filenameStem,
                                invoice.issued_on,
                                invoice.due_on,
                                artifact.headers,
                                artifact.rows,
                              ));
                            }}
                          >
                            CSV
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11.5px]"
                            onClick={() => {
                              const artifact = feeInvoiceArtifact(invoice, schoolName);
                              void import("@/lib/export").then((m) => m.downloadPdf(
                                "Fee invoice",
                                schoolName,
                                invoice.issued_on,
                                invoice.due_on,
                                artifact.headers,
                                artifact.rows,
                                artifact.summary,
                              ));
                            }}
                          >
                            PDF
                          </Button>
                        </div>
                      </TableCell>
                      {canRecord ? (
                        <TableCell>
                          {invoice.status === "pending" &&
                          Number(invoice.paid_amount) < Number(invoice.amount) ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-[12px]"
                              onClick={() => setRecording(invoice)}
                            >
                              Record payment
                            </Button>
                          ) : null}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <RecordPaymentDialog
        schoolId={schoolId}
        invoice={recording}
        open={recording !== null}
        onOpenChange={(v) => {
          if (!v) setRecording(null);
        }}
      />
    </Card>
  );
}
