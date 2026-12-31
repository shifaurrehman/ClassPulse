"use client";

import { LockIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { FeeStructureCard } from "@/components/fees/fee-structure-card";
import { FeesInvoicesCard } from "@/components/fees/fees-invoices-card";
import { IssueInvoicesCard } from "@/components/fees/issue-invoices-card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useClasses,
  useCurrentYear,
  useEnrollments,
  useFeeAssignments,
  useFeeHeads,
} from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";
import { parseClassPulseError } from "@classpulse/shared";

/** School-side fees (F21 / AD-28, #97): a separate domain from the SaaS
 *  subscription — reporting-only, manual collection first. Fee surfaces are
 *  principal/VP: teachers are denied at the RLS layer; the page renders a
 *  notice rather than relying on hidden navigation alone. */
export default function FeesPage() {
  const schoolId = useSchoolStore((s) => s.active?.schoolId) ?? "";
  const schoolName = useSchoolStore((s) => s.active?.schoolName) ?? "";
  const role = useSchoolStore((s) => s.active?.role) ?? "teacher";

  const classes = useClasses(schoolId, { activeOnly: false });
  const enrollments = useEnrollments(schoolId);
  const heads = useFeeHeads(schoolId);
  const assignments = useFeeAssignments(schoolId);
  const year = useCurrentYear(schoolId);

  if (role === "teacher") {
    return (
      <Card className="[--card-spacing:0px]">
        <div className="flex items-center gap-3 border-b border-line px-5.5 pt-4.5 pb-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-subtle text-ink-secondary">
            <LockIcon aria-hidden="true" className="size-4.5" />
          </span>
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-ink-primary">
              Fees are managed by the office
            </h1>
            <p className="mt-0.5 text-[12.5px] text-ink-secondary">
              Fee records are visible to principals and vice principals only.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  const loading =
    !schoolId ||
    classes.isLoading ||
    enrollments.isLoading ||
    heads.isLoading ||
    assignments.isLoading ||
    year.isLoading;
  const pageError =
    classes.error ?? enrollments.error ?? heads.error ?? assignments.error ?? year.error ?? null;

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-52 rounded-xl" />
      </div>
    );
  }

  if (pageError) {
    return (
      <p className="rounded-lg bg-status-absent-bg px-3 py-2 text-[13px] font-medium text-status-absent-text">
        {parseClassPulseError(pageError).message}
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-[26px] font-bold tracking-tight text-ink-primary">
          Fees
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Your school&apos;s own fee collection — separate from your ClassPulse subscription
        </p>
      </div>

      <FeeStructureCard schoolId={schoolId} classes={classes.data ?? []} />
      <IssueInvoicesCard
        schoolId={schoolId}
        classes={classes.data ?? []}
        enrollments={enrollments.data ?? []}
        heads={heads.data ?? []}
        assignments={assignments.data ?? []}
      />
      <FeesInvoicesCard
        schoolId={schoolId}
        schoolName={schoolName}
        classes={classes.data ?? []}
        canRecord
      />
    </div>
  );
}
