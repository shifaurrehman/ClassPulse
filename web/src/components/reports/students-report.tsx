"use client";

import { shortDate } from "@classpulse/shared";

import { ExportButtons } from "@/components/reports/report-toolbar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LOW_ATTENDANCE_THRESHOLD, type StudentRow } from "@/lib/reports";

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

export function StudentsReport({
  schoolName,
  fromIso,
  toIso,
  rows,
  isLoading,
}: {
  schoolName: string;
  fromIso: string;
  toIso: string;
  rows: StudentRow[];
  isLoading: boolean;
}) {
  const flagged = rows.filter((r) => r.lowAttendance).length;
  const headers = ["Student", "Class", "Present", "Late", "Absent", "Rate", "Flag"];
  const exportRows = rows.map((r) => [
    r.studentName,
    r.className,
    r.present,
    r.late,
    r.absent,
    pct(r.rate),
    r.lowAttendance ? "Below 90%" : "",
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-secondary">
          Most at-risk first ·{" "}
          <span className="font-medium tabular text-status-pending-text">{flagged}</span> below{" "}
          {Math.round(LOW_ATTENDANCE_THRESHOLD * 100)}% ({shortDate(fromIso)} – {shortDate(toIso)})
        </p>
        <ExportButtons
          reportName="student-attendance"
          reportTitle="Student Attendance"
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
              No attendance records for any student in this range.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                  <TableHead className="text-[11px] font-medium uppercase tracking-wide">Student</TableHead>
                  <TableHead className="text-[11px] font-medium uppercase tracking-wide">Class</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Present</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Late</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Absent</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.studentId}>
                    <TableCell className="font-medium">
                      {r.studentName}
                      {r.lowAttendance && (
                        <Badge className="ml-2 border-transparent bg-status-pending-bg text-status-pending-text hover:bg-status-pending-bg">
                          Below {Math.round(LOW_ATTENDANCE_THRESHOLD * 100)}%
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-ink-secondary">{r.className}</TableCell>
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
