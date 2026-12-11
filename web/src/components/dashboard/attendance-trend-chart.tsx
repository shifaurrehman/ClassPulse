"use client";

import type { AttendanceTrendPoint } from "@classpulse/shared";
import { shortDate } from "@classpulse/shared";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";

const chartConfig = {
  present: { label: "Present", color: "var(--chart-3)" },
  late: { label: "Late", color: "var(--chart-4)" },
  absent: { label: "Absent", color: "var(--chart-5)" },
} satisfies ChartConfig;

/** Token-chromed tooltip with the day's rate as a footer line. */
function TrendTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ dataKey?: string; value?: number | string; payload?: AttendanceTrendPoint }>;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  const rows = [
    { key: "present", label: "Present", value: point?.present ?? 0 },
    { key: "late", label: "Late", value: point?.late ?? 0 },
    { key: "absent", label: "Absent", value: point?.absent ?? 0 },
  ];
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  const rate = total > 0 ? Math.round(((rows[0].value + rows[1].value) / total) * 100) : null;
  return (
    <div className="min-w-44 rounded-lg border border-line bg-popover px-3 py-2 text-xs">
      <p className="mb-1.5 font-medium text-ink-primary">{point ? shortDate(point.date) : ""}</p>
      <div className="grid gap-1">
        {rows.map((row) => (
          <div key={row.key} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink-secondary">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-[2px]"
                style={{ backgroundColor: `var(--chart-${row.key === "present" ? 3 : row.key === "late" ? 4 : 5})` }}
              />
              {row.label}
            </span>
            <span className="font-medium tabular text-ink-primary">{row.value}</span>
          </div>
        ))}
      </div>
      <div className="mt-1.5 border-t border-line pt-1.5 text-ink-secondary">
        Attendance <span className="font-medium tabular text-ink-primary">{rate === null ? "—" : `${rate}%`}</span>
      </div>
    </div>
  );
}

export function AttendanceTrendChart({
  points,
  isLoading,
}: {
  points: AttendanceTrendPoint[];
  isLoading: boolean;
}) {
  const daysWithData = points.filter((p) => p.submittedSessions > 0).length;

  return (
    <>
      {isLoading ? (
        <p className="pt-16 text-center text-sm text-muted-foreground">Loading trend…</p>
      ) : daysWithData < 2 ? (
        <div className="flex h-[220px] flex-col items-center justify-center gap-2 text-center">
          <p className="text-sm text-ink-secondary">
            The trend builds as attendance comes in — check back after the first submission.
          </p>
        </div>
      ) : (
        <ChartContainer config={chartConfig} className="h-[260px] w-full">
          <BarChart data={points} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => shortDate(d)}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              interval="preserveStartEnd"
            />
            <YAxis
              width={28}
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<TrendTooltip />} />
            <Bar
              dataKey="present"
              stackId="attendance"
              fill="var(--color-present)"
              stroke="var(--card)"
              strokeWidth={2}
              barSize={20}
            />
            <Bar
              dataKey="late"
              stackId="attendance"
              fill="var(--color-late)"
              stroke="var(--card)"
              strokeWidth={2}
              barSize={20}
            />
            <Bar
              dataKey="absent"
              stackId="attendance"
              fill="var(--color-absent)"
              stroke="var(--card)"
              strokeWidth={2}
              barSize={20}
              radius={[3, 3, 0, 0]}
            />
            <ChartLegend content={<ChartLegendContent />} />
          </BarChart>
        </ChartContainer>
      )}
    </>
  );
}
