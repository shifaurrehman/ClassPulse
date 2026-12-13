"use client";

import { shortDate } from "@classpulse/shared";

import { ExportButtons } from "@/components/reports/report-toolbar";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DailyRow } from "@/lib/reports";

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

export function OverviewReport({
  schoolName,
  fromIso,
  toIso,
  rows,
  isLoading,
}: {
  schoolName: string;
  fromIso: string;
  toIso: string;
  rows: DailyRow[];
  isLoading: boolean;
}) {
  const totals = rows.reduce(
    (acc, r) => ({
      present: acc.present + r.present,
      late: acc.late + r.late,
      absent: acc.absent + r.absent,
    }),
    { present: 0, late: 0, absent: 0 },
  );
  const totalRecords = totals.present + totals.late + totals.absent;
  const rangeRate =
    totalRecords > 0 ? (totals.present + totals.late) / totalRecords : null;

  const headers = ["Date", "Present", "Late", "Absent", "Rate"];
  const exportRows = rows.map((r) => [r.date, r.present, r.late, r.absent, pct(r.rate)]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-secondary">
          Range attendance{" "}
          <span className="font-medium tabular text-ink-primary">{pct(rangeRate)}</span> ·{" "}
          <span className="tabular">{totalRecords}</span> records across{" "}
          <span className="tabular">{rows.length}</span> day{rows.length === 1 ? "" : "s"} ·{" "}
          {shortDate(fromIso)} – {shortDate(toIso)}
        </p>
        <ExportButtons
          reportName="attendance-overview"
          reportTitle="Attendance Overview"
          schoolName={schoolName}
          fromIso={fromIso}
          toIso={toIso}
          headers={headers}
          rows={exportRows}
        />
      </div>

      <Card>
        <CardContent className="pb-0">
          {isLoading ? (
            <p className="py-6 text-sm text-muted-foreground">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              No submitted attendance in this range.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                  <TableHead className="text-[11px] font-medium uppercase tracking-wide">Date</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Present</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Late</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Absent</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.date}>
                    <TableCell className="font-medium tabular">{shortDate(r.date)}</TableCell>
                    <TableCell className="text-right tabular text-status-present-text">{r.present}</TableCell>
                    <TableCell className="text-right tabular text-status-pending-text">{r.late}</TableCell>
                    <TableCell className="text-right tabular text-status-absent-text">{r.absent}</TableCell>
                    <TableCell className="text-right tabular">{pct(r.rate)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
