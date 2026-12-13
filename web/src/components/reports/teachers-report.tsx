"use client";

import { shortDate } from "@classpulse/shared";

import { ExportButtons } from "@/components/reports/report-toolbar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SubmissionRow, TeacherRow } from "@/lib/reports";

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

function timeInTimeZone(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(new Date(instant));
}

export function TeachersReport({
  schoolName,
  fromIso,
  toIso,
  timeZone,
  teacherRows,
  submissionRows,
  isLoading,
}: {
  schoolName: string;
  fromIso: string;
  toIso: string;
  timeZone: string;
  teacherRows: TeacherRow[];
  submissionRows: SubmissionRow[];
  isLoading: boolean;
}) {
  const teacherHeaders = ["Teacher", "Present days", "Late days", "Absent days", "Rate"];
  const teacherExport = teacherRows.map((r) => [
    r.teacherName,
    r.present,
    r.late,
    r.absent,
    pct(r.rate),
  ]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Teacher attendance</CardTitle>
            <CardDescription>
              Recorded by the vice principal ({shortDate(fromIso)} – {shortDate(toIso)}).
            </CardDescription>
          </div>
          <ExportButtons
            reportName="teacher-attendance"
            reportTitle="Teacher Attendance"
            schoolName={schoolName}
            fromIso={fromIso}
            toIso={toIso}
            headers={teacherHeaders}
            rows={teacherExport}
          />
        </CardHeader>
        <CardContent className="pb-0">
          {isLoading ? (
            <p className="py-6 text-sm text-muted-foreground">Loading…</p>
          ) : teacherRows.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              No teacher attendance submitted in this range.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                  <TableHead className="text-[11px] font-medium uppercase tracking-wide">Teacher</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Present days</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Late days</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Absent days</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teacherRows.map((r) => (
                  <TableRow key={r.membershipId}>
                    <TableCell className="font-medium">{r.teacherName}</TableCell>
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

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Submission discipline</CardTitle>
            <CardDescription>
              Days with submitted attendance per class — most-missed first.
            </CardDescription>
          </div>
          <ExportButtons
            reportName="submission-discipline"
            reportTitle="Submission Discipline"
            schoolName={schoolName}
            fromIso={fromIso}
            toIso={toIso}
            headers={["Class", "Submitted", "Expected", "Missed", "Last submitted"]}
            rows={submissionRows.map((r) => [
              r.className,
              r.daysSubmitted,
              r.daysExpected,
              r.missedDays,
              r.lastSubmittedAt ? timeInTimeZone(r.lastSubmittedAt, timeZone) : "—",
            ])}
          />
        </CardHeader>
        <CardContent className="pb-0">
          {isLoading ? (
            <p className="py-6 text-sm text-muted-foreground">Loading…</p>
          ) : submissionRows.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No classes yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                  <TableHead className="text-[11px] font-medium uppercase tracking-wide">Class</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Submitted</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Expected</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Missed</TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wide">Last submitted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {submissionRows.map((r) => (
                  <TableRow key={r.classId}>
                    <TableCell className="font-medium">{r.className}</TableCell>
                    <TableCell className="text-right tabular text-status-present-text">{r.daysSubmitted}</TableCell>
                    <TableCell className="text-right tabular">{r.daysExpected}</TableCell>
                    <TableCell className="text-right tabular text-status-absent-text">{r.missedDays}</TableCell>
                    <TableCell className="text-right tabular text-ink-secondary">
                      {r.lastSubmittedAt ? timeInTimeZone(r.lastSubmittedAt, timeZone) : "—"}
                    </TableCell>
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
