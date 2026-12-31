"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { formatPkr, parseClassPulseError, qk, type FeeInvoiceRead } from "@classpulse/shared";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** Record a fee payment (F21, #97): appends ONE immutable payment via the
 *  canonical RPC. Misrecordings are never edited — correct them with an
 *  offsetting entry + note (AD-28 append-only stance). The form is keyed by
 *  invoice id so every open starts from that invoice's live balance. */

const METHODS = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank transfer" },
] as const;

export function RecordPaymentDialog({
  schoolId,
  invoice,
  open,
  onOpenChange,
}: {
  schoolId: string;
  invoice: FeeInvoiceRead | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        {invoice ? (
          <RecordPaymentForm
            key={invoice.id}
            schoolId={schoolId}
            invoice={invoice}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function RecordPaymentForm({
  schoolId,
  invoice,
  onDone,
}: {
  schoolId: string;
  invoice: FeeInvoiceRead;
  onDone: () => void;
}) {
  const supabase = getSupabaseBrowserClient();
  const queryClient = useQueryClient();

  const balance = Math.max(Number(invoice.amount) - Number(invoice.paid_amount), 0);
  const [amount, setAmount] = useState(String(balance));
  const [paidOn, setPaidOn] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<"cash" | "bank_transfer">("cash");
  const [note, setNote] = useState("");

  const record = useMutation({
    mutationFn: async () => {
      const value = Number(amount);
      if (!Number.isFinite(value) || value <= 0) {
        throw new Error("Amount must be greater than zero.");
      }
      const { error } = await supabase.rpc("record_fee_payment", {
        p_school_id: schoolId,
        p_invoice_id: invoice.id,
        p_amount: value,
        p_paid_on: paidOn,
        p_method: method,
        p_note: note.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Payment recorded.");
      onDone();
      void queryClient.invalidateQueries({ queryKey: qk.school(schoolId).feeInvoices() });
      void queryClient.invalidateQueries({ queryKey: ["school", schoolId, "fee-invoices"] });
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Record a payment</DialogTitle>
        <DialogDescription>
          {invoice.student_name} · {invoice.period_key} · balance {formatPkr(balance)} of{" "}
          {formatPkr(Number(invoice.amount))}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="pay-amount">Amount (PKR)</Label>
            <Input
              id="pay-amount"
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              className="tabular h-9 bg-canvas"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pay-date">Paid on</Label>
            <Input
              id="pay-date"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              className="tabular h-9 bg-canvas"
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Method</Label>
          <Select value={method} onValueChange={(v) => setMethod(v as "cash" | "bank_transfer")}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {METHODS.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pay-note">Note (optional)</Label>
          <Input
            id="pay-note"
            placeholder="e.g. receipt #, correction reference"
            className="h-9 bg-canvas"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <p className="text-[11.5px] text-ink-muted">
            Payments are permanent — fix mistakes with an offsetting entry and a note, never an
            edit.
          </p>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={record.isPending}>
          Cancel
        </Button>
        <Button disabled={record.isPending} onClick={() => record.mutate()}>
          {record.isPending ? "Recording…" : "Record payment"}
        </Button>
      </DialogFooter>
    </>
  );
}
