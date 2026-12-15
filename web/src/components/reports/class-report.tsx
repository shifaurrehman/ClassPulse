"use client";

import type { ClassRow, ClassSessionLogRow } from "@classpulse/shared";
import { shortDate } from "@classpulse/shared";

import { cn } from "cn";

import { DrilldownHeader } from "@/components/reports/drilldown-header";
import { ExportButtons } from "@/components/reports/report-toolbar";
import { ReportKpi } from "@/components/reports/report-kpi";
import { ReportTable, type ReportRow } from "@/components/reports/report-table";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const th = "text-[11px] font-medium uppercase tracking-wide";
const thCenter = `text-center ${th}`;

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

/** Individual class report (F18 drill-down): KPIs, per-student breakdown,
 *  and the session-by-session submission log. */
export function ClassReport({
  classRow,
  students,
  sessionLog,
  schoolName,
  fromIso,
  toIso,
  isLoading,
  onBack,
  onStudentClick,
}: {
  classRow: ClassRow;
  students: ReportRow[];
  sessionLog: ClassSessionLogRow[];
  schoolName: string;
  fromIso: string;
  toIso: string;
  isLoading: boolean;
  onBack: () => void;
  onStudentClick?: (row: ReportRow) => void;
}) {
  const exportHeaders = [
    "Date recorded",
    "Student",
    "Present",
    "Late",
    "Absent",
    "Attendance rate",
  ];
  const exportRows = students.map((r) => [
    r.lastRecorded ?? "—",
    r.name,
    r.present,
    r.late,
    r.absent,
    pct(r.rate),
  ]);

  return (
    <div className="space-y-5">
      <DrilldownHeader
        backLabel="All classes"
        onBack={onBack}
        title={classRow.className}
        subtitle={`Class report · ${shortDate(fromIso)} – ${shortDate(toIso)}`}
        actions={
          <ExportButtons
            reportName={`class-report-${classRow.className.toLowerCase().replace(/\s+/g, "-")}`}
            reportTitle={`${classRow.className} Report`}
            schoolName={schoolName}
            fromIso={fromIso}
            toIso={toIso}
            headers={exportHeaders}
            rows={exportRows}
            summary={[
              { label: "Roster", value: String(classRow.rosterSize) },
              { label: "Sessions", value: String(classRow.sessionsHeld) },
              { label: "Attendance", value: pct(classRow.rate) },
              { label: "Flagged students", value: String(classRow.flaggedStudents) },
              { label: "Present", value: String(classRow.present) },
              { label: "Late", value: String(classRow.late) },
              { label: "Absent", value: String(classRow.absent) },
            ]}
          />
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ReportKpi
          label="Class Attendance"
          value={pct(classRow.rate)}
          tone={classRow.rate !== null && classRow.rate < 0.9 ? "warn" : "default"}
          sub={`Across ${classRow.sessionsHeld} session${classRow.sessionsHeld === 1 ? "" : "s"} in range`}
        />
        <ReportKpi label="Roster" value={String(classRow.rosterSize)} sub="Active enrollments" />
        <ReportKpi
          label="Sessions Held"
          value={String(classRow.sessionsHeld)}
          sub="Submitted in this range"
        />
        <ReportKpi
          label={`Below ${Math.round(0.9 * 100)}% Threshold`}
          badge={
            classRow.flaggedStudents > 0 ? (
              <span className="rounded-full bg-status-pending-bg px-2 py-0.5 text-[11px] font-semibold text-status-pending-text">
                Action needed
              </span>
            ) : undefined
          }
          value={String(classRow.flaggedStudents)}
          tone={classRow.flaggedStudents > 0 ? "warn" : "default"}
          sub="Students under 90% in this class"
        />
      </div>

      <ReportTable
        entity="students"
        rows={students}
        classes={[{ id: classRow.classId, name: classRow.className }]}
        isLoading={isLoading}
        onRowClick={onStudentClick}
        showClassFilter={false}
      />

      <Card>
        <div className="px-(--card-spacing) pt-(--card-spacing)">
          <span className="text-base font-semibold text-ink-primary">Session Log</span>
          <p className="mt-1 text-xs text-ink-muted">
            Submission discipline for {classRow.className}, newest first.
          </p>
        </div>
        <div className="px-(--card-spacing) pt-4 pb-(--card-spacing)">
          {isLoading ? (
            <p className="py-6 text-sm text-muted-foreground">Loading…</p>
          ) : sessionLog.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              No sessions submitted in this range.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                  <TableHead className={thCenter}>Date</TableHead>
                  <TableHead className={thCenter}>Submitted</TableHead>
                  <TableHead className={thCenter}>On time</TableHead>
                  <TableHead className={thCenter}>Present</TableHead>
                  <TableHead className={thCenter}>Late</TableHead>
                  <TableHead className={thCenter}>Absent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessionLog.map((s) => (
                  <TableRow key={s.sessionId}>
                    <TableCell className="text-center tabular text-ink-primary">
                      {shortDate(s.date)}
                    </TableCell>
                    <TableCell className="text-center tabular text-ink-secondary">
                      {s.submittedAt ? new Date(s.submittedAt).toLocaleDateString() : "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      {s.onTime === null ? (
                        <span className="text-ink-muted">—</span>
                      ) : s.onTime ? (
                        <Badge className="border-transparent bg-status-present-bg px-1.5 py-0 text-[10px] text-status-present-text hover:bg-status-present-bg">
                          On time
                        </Badge>
                      ) : (
                        <Badge className="border-transparent bg-status-pending-bg px-1.5 py-0 text-[10px] text-status-pending-text hover:bg-status-pending-bg">
                          Next day
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className={cn("text-center tabular text-status-present-text")}>{s.present}</TableCell>
                    <TableCell className="text-center tabular text-status-pending-text">{s.late}</TableCell>
                    <TableCell className="text-center tabular text-status-absent-text">{s.absent}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>
    </div>
  );
}
