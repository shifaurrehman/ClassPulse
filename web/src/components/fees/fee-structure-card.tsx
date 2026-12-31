"use client";

import { useState } from "react";
import { ArchiveIcon, PlusIcon, RotateCcwIcon } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  formatPkr,
  parseClassPulseError,
  qk,
  type FeeHead,
  type FeePeriodType,
  type SchoolClass,
} from "@classpulse/shared";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFeeAssignments, useFeeHeads } from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** Fees → structure (F21, #97): fee heads + per-class assignments — the only
 *  sanctioned direct client write path in the fee domain (office policies
 *  enforce principal/VP; teachers are denied at RLS). Heads archive, never
 *  delete; assignments are explicit amounts (the default is a creation
 *  convenience, not a live link — amounts snapshot at issue time). */

const PERIOD_LABEL: Record<FeePeriodType, string> = {
  monthly: "Monthly",
  term: "Per term",
  one_time: "One-time",
};

export function FeeStructureCard({
  schoolId,
  classes,
}: {
  schoolId: string;
  classes: SchoolClass[];
}) {
  const supabase = getSupabaseBrowserClient();
  const queryClient = useQueryClient();
  const heads = useFeeHeads(schoolId);
  const assignments = useFeeAssignments(schoolId);

  const [name, setName] = useState("");
  const [period, setPeriod] = useState<FeePeriodType>("monthly");
  const [defaultAmount, setDefaultAmount] = useState("");

  const [assignHeadId, setAssignHeadId] = useState("");
  const [assignAmount, setAssignAmount] = useState("");
  const [allClasses, setAllClasses] = useState(true);
  const [assignClassId, setAssignClassId] = useState("");

  const activeClasses = classes.filter((c) => c.archived_at === null);
  const activeHeads = (heads.data ?? []).filter((h) => h.archived_at === null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: qk.school(schoolId).feeHeads });
    void queryClient.invalidateQueries({ queryKey: qk.school(schoolId).feeAssignments });
  };

  const createHead = useMutation({
    mutationFn: async () => {
      const amount = Number(defaultAmount);
      if (!Number.isFinite(amount) || amount < 0) {
        throw new Error("Default amount must be zero or more.");
      }
      const { error } = await supabase.from("fee_heads").insert({
        school_id: schoolId,
        name: name.trim(),
        period,
        default_amount: amount,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Fee head created.");
      setName("");
      setDefaultAmount("");
      invalidate();
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  const setArchived = useMutation({
    mutationFn: async ({ head, archived }: { head: FeeHead; archived: boolean }) => {
      const { error } = await supabase
        .from("fee_heads")
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq("id", head.id);
      if (error) throw error;
    },
    onSuccess: (_void, { head, archived }) => {
      toast.success(archived ? `"${head.name}" archived.` : `"${head.name}" restored.`);
      invalidate();
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  const assign = useMutation({
    mutationFn: async () => {
      const amount = Number(assignAmount);
      if (!assignHeadId) throw new Error("Pick a fee head.");
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("Assigned amount must be greater than zero.");
      }
      const targets = allClasses ? activeClasses : activeClasses.filter((c) => c.id === assignClassId);
      if (targets.length === 0) throw new Error("Pick at least one class.");

      const rows = targets.map((c) => ({
        school_id: schoolId,
        fee_head_id: assignHeadId,
        class_id: c.id,
        academic_year_id: c.academic_year_id,
        amount,
      }));
      const { error } = await supabase.from("fee_assignments").upsert(rows, {
        onConflict: "fee_head_id,class_id,academic_year_id",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Fee assignment saved.");
      setAssignAmount("");
      invalidate();
    },
    onError: (err) => toast.error(parseClassPulseError(err).message),
  });

  const assignmentCount = (headId: string) =>
    (assignments.data ?? []).filter((a) => a.fee_head_id === headId).length;

  return (
    <Card className="[--card-spacing:0px]">
      <div className="flex items-center gap-3 border-b border-line px-5.5 pt-4.5 pb-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-subtle text-brand-text">
          <PlusIcon aria-hidden="true" className="size-4.5" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ink-primary">Fee structure</h2>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            Heads and per-class amounts — issued invoices never change when you edit these
          </p>
        </div>
      </div>

      <div className="space-y-5 px-5.5 py-5">
        {/* Create a head */}
        <div className="grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="fee-head-name">New fee head</Label>
            <Input
              id="fee-head-name"
              placeholder="e.g. Monthly Tuition"
              className="h-9 bg-canvas"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Period</Label>
            <Select value={period} onValueChange={(v) => setPeriod(v as FeePeriodType)}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="term">Per term</SelectItem>
                <SelectItem value="one_time">One-time</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fee-head-amount">Default (PKR)</Label>
            <Input
              id="fee-head-amount"
              type="number"
              min={0}
              inputMode="decimal"
              className="tabular h-9 bg-canvas"
              placeholder="2500"
              value={defaultAmount}
              onChange={(e) => setDefaultAmount(e.target.value)}
            />
          </div>
          <Button
            className="h-9"
            disabled={createHead.isPending || !name.trim()}
            onClick={() => createHead.mutate()}
          >
            Add head
          </Button>
        </div>

        {/* Heads list */}
        {(heads.data ?? []).length === 0 ? (
          <p className="rounded-lg border border-line bg-subtle px-3 py-2.5 text-[13px] text-ink-secondary">
            No fee heads yet — create the first one above (e.g. Monthly Tuition).
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {(heads.data ?? []).map((head) => (
              <li key={head.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="min-w-0 truncate text-[13.5px] font-semibold text-ink-primary">
                    {head.name}
                  </span>
                  <Badge className="border-line bg-subtle text-ink-secondary">
                    {PERIOD_LABEL[head.period]}
                  </Badge>
                  {head.archived_at ? (
                    <Badge className="border-line bg-subtle text-ink-muted">Archived</Badge>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="tabular text-[12.5px] text-ink-secondary">
                    {formatPkr(head.default_amount)} default · {assignmentCount(head.id)} class
                    {assignmentCount(head.id) === 1 ? "" : "es"}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1.5 px-2 text-[12px]"
                    disabled={setArchived.isPending}
                    onClick={() =>
                      setArchived.mutate({ head, archived: head.archived_at === null })
                    }
                  >
                    {head.archived_at ? (
                      <>
                        <RotateCcwIcon aria-hidden="true" className="size-3.5" /> Restore
                      </>
                    ) : (
                      <>
                        <ArchiveIcon aria-hidden="true" className="size-3.5" /> Archive
                      </>
                    )}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Assign to classes */}
        <div className="rounded-lg border border-line p-3.5">
          <p className="text-[12.5px] font-semibold text-ink-primary">Assign a head to classes</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr]">
            <div className="space-y-1.5">
              <Label>Fee head</Label>
              <Select value={assignHeadId} onValueChange={setAssignHeadId}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Pick a head" />
                </SelectTrigger>
                <SelectContent>
                  {activeHeads.map((head) => (
                    <SelectItem key={head.id} value={head.id}>
                      {head.name} ({formatPkr(head.default_amount)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assign-amount">Amount (PKR)</Label>
              <Input
                id="assign-amount"
                type="number"
                min={0}
                inputMode="decimal"
                className="tabular h-9 bg-canvas"
                placeholder="2500"
                value={assignAmount}
                onChange={(e) => setAssignAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Classes</Label>
              {allClasses ? (
                <div className="flex h-9 items-center text-[13px] text-ink-secondary">
                  All {activeClasses.length} active classes
                </div>
              ) : (
                <Select value={assignClassId} onValueChange={setAssignClassId}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Pick a class" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeClasses.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-ink-secondary">
              <input
                type="checkbox"
                className="size-4 accent-[var(--brand-primary)]"
                checked={allClasses}
                onChange={(e) => setAllClasses(e.target.checked)}
              />
              Bulk-assign to every active class
            </label>
            <Button
              variant="outline"
              className="h-9"
              disabled={assign.isPending || !assignHeadId}
              onClick={() => assign.mutate()}
            >
              Save assignment
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
