"use client";

import Link from "next/link";

import { webRoutes } from "@classpulse/shared";

import { useBillingStatus } from "@/lib/api";

/**
 * AD-24 grace ladder, surfaced to every member of the School:
 * trial countdown → amber warning with block countdown → red blocked bar.
 * Reads/management are never blocked — this is about attendance submissions.
 */
export function BillingBanner({ schoolId }: { schoolId: string }) {
  const status = useBillingStatus(schoolId);
  const s = status.data ?? undefined;
  if (!s || s.state === "active" || s.state === "none" || s.state === "canceled") return null;

  const days = s.days_remaining ?? 0;
  const settingsLink = (
    <Link className="underline underline-offset-2" href={webRoutes.settings(schoolId)}>
      Settings → Billing
    </Link>
  );

  if (s.state === "trialing") {
    return (
      <div className="border-b border-line bg-subtle px-4 py-2 text-center text-xs text-ink-secondary">
        <span className="tabular-nums">
          Trial — {days} day{days === 1 ? "" : "s"} left.
        </span>{" "}
        Choose a plan in {settingsLink} to keep attendance running after the trial.
      </div>
    );
  }

  if (s.state === "trial_grace") {
    return (
      <div className="border-b border-status-late-bg bg-status-late-bg px-4 py-2 text-center text-xs font-medium text-status-late-text">
        <span className="tabular-nums">
          Trial ended — attendance submission will be blocked in {days} day{days === 1 ? "" : "s"}.
        </span>{" "}
        Select a plan in {settingsLink}.
      </div>
    );
  }

  if (s.state === "past_due") {
    return (
      <div className="border-b border-status-late-bg bg-status-late-bg px-4 py-2 text-center text-xs font-medium text-status-late-text">
        <span className="tabular-nums">
          Payment overdue — attendance submission will be blocked in {days} day{days === 1 ? "" : "s"}.
        </span>{" "}
        See {settingsLink}.
      </div>
    );
  }

  // blocked
  return (
    <div className="border-b border-status-absent-bg bg-status-absent-bg px-4 py-2 text-center text-xs font-semibold text-status-absent-text">
      Attendance submission is blocked while payment is pending. The Principal can review{" "}
      {settingsLink}; everything already recorded stays available.
    </div>
  );
}
