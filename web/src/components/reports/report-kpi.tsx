"use client";

import type { ReactNode } from "react";

import { cn } from "cn";

import { Card } from "@/components/ui/card";

/** KPI card for the reports strip (mockup layout, token styling). */
export function ReportKpi({
  label,
  badge,
  value,
  tone = "default",
  sub,
}: {
  label: string;
  badge?: ReactNode;
  value: string;
  tone?: "default" | "warn" | "good";
  sub: string;
}) {
  return (
    <Card size="sm">
      <div className="flex items-center justify-between gap-2 px-(--card-spacing) pt-(--card-spacing)">
        <span className="text-[13px] font-medium text-ink-secondary">{label}</span>
        {badge}
      </div>
      <div className="px-(--card-spacing) pb-(--card-spacing)">
        <span
          className={cn(
            "text-[28px] font-semibold tabular leading-none tracking-tight",
            tone === "warn" && "text-status-pending-text",
            tone === "good" && "text-status-present-text",
            tone === "default" && "text-ink-primary",
          )}
        >
          {value}
        </span>
        <div className="mt-2 text-xs text-ink-muted">{sub}</div>
      </div>
    </Card>
  );
}
