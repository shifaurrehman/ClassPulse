"use client";

import { useMemo, useState } from "react";
import { CalendarPlusIcon } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  formatPkr,
  monthlyPeriodKey,
  parseClassPulseError,
  qk,
  type Enrollment,
  type FeeAssignment,
  type FeeHead,
  type SchoolClass,
} from "@classpulse/shared";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** Fees → issue a period (F21, #97): pick classes + period key + due date,
 *  preview the exact counts the RPC will write, then issue. Issuing is
 *  idempotent per (student, period) — re-running skips what already exists
 *  and reports both counts. Amounts snapshot at issue time. */

function plusDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

interface ClassPreview {
  cls: SchoolClass;
  students: number;
  amount: number;
  assigned: boolean;
}

export function IssueInvoicesCard({
  schoolId,
  classes,
  enrollments,
  heads,
  assignments,
}: {
  schoolId: string;
  classes: SchoolClass[];
  enrollments: Enrollment[];
  heads: FeeHead[];
  assignments: FeeAssignment[];
}) {
  const supabase = getSupabaseBrowserClient();
  const queryClient = useQueryClient();

  const [periodKey, setPeriodKey] = useState(monthlyPeriodKey(new Date()));
  const [dueOn, setDueOn] = useState(plusDays(7));
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const activeHeads = new Set(
    heads.filter((h) => h.archived_at === null).map((h) => h.id),
  );

  const previews = useMemo<ClassPreview[]>(() => {
    const active = classes.filter((c) => c.archived_at === null);
    const studentsByClass = new Map<string, number>();
    for (const e of enrollments) {
      if (e.status !== "active") continue;
      studentsByClass.set(e.class_id, (studentsByClass.get(e.class_id) ?? 0) + 1);
    }
    const amountByClass = new Map<string, number>();
    for (const a of assignments) {
      if (!activeHeads.has(a.fee_head_id)) continue;
      amountByClass.set(a.class_id, (amountByClass.get(a.class_id) ?? 0) + Number(a.amount));
    }
    return active.map((cls) => ({
      cls,
      students: studentsByClass.get(cls.id) ?? 0,
      amount: amountByClass.get(cls.id) ?? 0,
      assigned: (amountByClass.get(cls.id) ?? 0) > 0,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes, enrollments, assignments, heads.length]);

  const selectedPreviews = previews.filter(
    (p) => selected.has(p.cls.id) && p.assigned && p.students > 0,
  );
  const totalStudents = selectedPreviews.reduce((sum, p) => sum + p.students, 0);

  const issue = useMutation({
    mutationFn: async () => {
      const classIds = selectedPreviews.map((p) => p.cls.id);
      if (classIds.length === 0) throw new Error("Select at least one class with fees and students.");
      const { data, error } = await supabase.rpc("issue_fee_invoices", {
        p_school_id: schoolId,
        p_period_key: periodKey.trim(),
        p_due_on: dueOn,
        p_class_ids: classIds,
      });
      if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data;
      return result as { created: number; skipped: number };
    },
    onSuccess: (result) => {
      toast.success(
        `Issued ${result.created} invoice${result.created === 1 ? "" : "s"}${
          result.skipped > 0 ? ` · ${result.skipped} already existed (skipped)` : ""
        }.`,
      );
      void queryClient.invalidateQueries({ queryKey: qk.school(schoolId).feeInvoices() });
      void queryClient.invalidateQueries({ queryKey: ["school", schoolId, "fee-invoices"] });
      setSelected(new Set());
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <Card className="[--card-spacing:0px]">
      <div className="flex items-center gap-3 border-b border-line px-5.5 pt-4.5 pb-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-subtle text-brand-text">
          <CalendarPlusIcon aria-hidden="true" className="size-4.5" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ink-primary">
            Issue a period
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            One invoice per actively-enrolled student — re-issuing the same period skips existing
            invoices
          </p>
        </div>
      </div>

      <div className="space-y-4 px-5.5 py-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fee-period-key">Period key</Label>
            <Input
              id="fee-period-key"
              placeholder="2027-01 · Term 1 · Admission"
              className="tabular h-9 bg-canvas"
              value={periodKey}
              onChange={(e) => setPeriodKey(e.target.value)}
            />
            <p className="text-[11.5px] text-ink-muted">
              Calendar month, term label, or a one-off label — unique per student per year
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fee-due-on">Due date</Label>
            <Input
              id="fee-due-on"
              type="date"
              min={plusDays(0)}
              className="tabular h-9 bg-canvas"
              value={dueOn}
              onChange={(e) => setDueOn(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[12.5px] font-semibold text-ink-primary">Classes</p>
          {previews.length === 0 ? (
            <p className="rounded-lg border border-line bg-subtle px-3 py-2.5 text-[13px] text-ink-secondary">
              No active classes yet.
            </p>
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {previews.map((p) => {
                const disabled = !p.assigned || p.students === 0;
                return (
                  <li key={p.cls.id} className="flex items-center gap-3 px-3 py-2.5">
                    <input
                      type="checkbox"
                      className="size-4 accent-[var(--brand-primary)]"
                      disabled={disabled}
                      checked={selected.has(p.cls.id)}
                      onChange={() => toggle(p.cls.id)}
                      aria-label={`Issue ${p.cls.name}`}
                    />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink-primary">
                      {p.cls.name}
                    </span>
                    <span className="tabular shrink-0 text-[12.5px] text-ink-secondary">
                      {p.students} student{p.students === 1 ? "" : "s"} ·{" "}
                      {p.assigned ? `${formatPkr(p.amount)} each` : "no fees assigned"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
          <p className="tabular text-[13px] text-ink-secondary">
            {selectedPreviews.length} class{selectedPreviews.length === 1 ? "" : "es"} selected ·{" "}
            <span className="font-semibold text-ink-primary">{totalStudents}</span> invoice
            {totalStudents === 1 ? "" : "s"} to create
          </p>
          <Button
            disabled={issue.isPending || selectedPreviews.length === 0}
            onClick={() => issue.mutate()}
          >
            {issue.isPending ? "Issuing…" : "Issue invoices"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
