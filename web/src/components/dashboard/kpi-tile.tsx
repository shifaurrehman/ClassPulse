"use client";

import type { LucideIcon } from "lucide-react";
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { useId } from "react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

import { cn } from "cn";

import { Card } from "@/components/ui/card";
import { useCountUp } from "@/hooks/use-count-up";

export interface KpiDelta {
  /** Signed, pre-formatted delta text, e.g. "+2.1 pp" or "−3". */
  text: string;
  direction: "up" | "down";
  /** Whether this direction is good (colors the pill by goodness, not direction). */
  good: boolean;
}

export function KpiTile({
  label,
  icon: Icon,
  value,
  format,
  delta,
  spark,
  progress,
  progressTone = "brand",
  sublabel,
  loading = false,
}: {
  label: string;
  icon: LucideIcon;
  /** Numeric value (counted up); null renders "—" (never a fake 0 or NaN). */
  value: number | null;
  format?: (n: number) => string;
  delta: KpiDelta | null;
  /** Last-7-days values for the sparkline (oldest → newest; null = no data that day). */
  spark?: Array<number | null>;
  /** Optional progress bar (0-100) instead of a sparkline — teacher tiles. */
  progress?: number | null;
  progressTone?: "brand" | "danger";
  /** Small line under the value, e.g. "of 3 teachers". */
  sublabel?: string | null;
  loading?: boolean;
}) {
  const animated = useCountUp(value ?? 0);
  const display =
    value === null ? "—" : (format ? format(animated) : String(animated));
  const gradientId = useId();

  return (
    <Card size="sm" className="gap-1">
      <div className="flex items-center justify-between px-(--card-spacing) pt-(--card-spacing)">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
            <Icon aria-hidden="true" className="size-4" />
          </span>
          <span className="text-sm text-ink-secondary">{label}</span>
        </div>
        {delta && (
          <span
            className={cn(
              "inline-flex items-center gap-1 text-xs font-medium",
              delta.good ? "text-status-present-text" : "text-status-absent-text",
            )}
          >
            {delta.direction === "up" ? (
              <TrendingUpIcon aria-hidden="true" className="size-3" />
            ) : (
              <TrendingDownIcon aria-hidden="true" className="size-3" />
            )}
            <span className="tabular">{delta.text}</span>
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-3 px-(--card-spacing) pb-(--card-spacing)">
        <div>
          {loading ? (
            <span className="text-3xl font-display font-semibold tracking-tight text-ink-muted">
              ···
            </span>
          ) : (
            <span className="text-3xl font-display font-semibold tracking-tight tabular">
              {display}
            </span>
          )}
          {sublabel && !loading && (
            <div className="mt-2 text-xs tabular text-ink-muted">{sublabel}</div>
          )}
        </div>
        {progress !== undefined && progress !== null && (
          <span className="w-24 shrink-0 pb-1.5" aria-hidden="true">
            <span className="relative block h-1.5 w-full rounded-full bg-subtle">
              <span
                className={cn(
                  "block h-full rounded-full transition-[width] duration-500",
                  progressTone === "brand" ? "bg-brand" : "bg-status-absent-text",
                )}
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              />
              {progressTone === "brand" && (
                <span
                  className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-primary-hover ring-2 ring-card"
                  style={{ left: `${Math.min(100, Math.max(0, progress))}%` }}
                />
              )}
            </span>
          </span>
        )}
        {spark && spark.length > 1 && (
          <span className="h-9 w-24 shrink-0" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={spark.map((v) => ({ v }))} margin={{ top: 2, right: 3, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
                <Area
                  dataKey="v"
                  stroke="var(--brand-primary)"
                  fill={`url(#${gradientId})`}
                  strokeWidth={1.5}
                  isAnimationActive={false}
                  dot={(dotProps: { cx?: number; cy?: number; index?: number }) =>
                    dotProps.index === spark.length - 1 ? (
                      <circle
                        cx={dotProps.cx}
                        cy={dotProps.cy}
                        r={2.8}
                        fill="var(--brand-primary)"
                        stroke="var(--card)"
                        strokeWidth={1}
                      />
                    ) : (
                      <g key={dotProps.index} />
                    )
                  }
                  connectNulls
                />
              </AreaChart>
            </ResponsiveContainer>
          </span>
        )}
      </div>
    </Card>
  );
}
