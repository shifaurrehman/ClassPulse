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
import type { ClassRow } from "@/lib/reports";

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

export function ClassesReport({
  schoolName,
  fromIso,
  toIso,
  rows,
  isLoading,
}: {
  schoolName: string;
  fromIso: string;
  toIso: string;
  rows: ClassRow[];
  isLoading: boolean;
}) {
  const headers = ["Class", "Days submitted", "Present", "Late", "Absent", "Rate"];
  const exportRows = rows.map((r) => [
    r.className,
    r.daysSubmitted,
    r.present,
    r.late,
    r.absent,
    pct(r.rate),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-secondary">
          Best first · attendance rate per class ({shortDate(fromIso)} – {shortDate(toIso)})
        </p>
        <ExportButtons
          reportName="class-comparison"
          reportTitle="Class Comparison"
          schoolName={schoolName}
          fromIso={fromIso}
          toIso={toIso}
          headers={headers}
          rows={exportRows}
        />
      </div>

      {isLoading ? (
        <p className="py-6 text-sm text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          No submitted attendance in this range.
        </p>
      ) : (
        <>
          <Card>
            <CardContent className="pb-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                    <TableHead className="text-[11px] font-medium uppercase tracking-wide">Class</TableHead>
                    <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Days</TableHead>
                    <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Present</TableHead>
                    <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Late</TableHead>
                    <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Absent</TableHead>
                    <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.classId}>
                      <TableCell className="font-medium">{r.className}</TableCell>
                      <TableCell className="text-right tabular">{r.daysSubmitted}</TableCell>
                      <TableCell className="text-right tabular text-status-present-text">{r.present}</TableCell>
                      <TableCell className="text-right tabular text-status-pending-text">{r.late}</TableCell>
                      <TableCell className="text-right tabular text-status-absent-text">{r.absent}</TableCell>
                      <TableCell className="text-right tabular">{pct(r.rate)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
