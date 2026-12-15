"use client";

import { shortDate } from "@classpulse/shared";

import { cn } from "cn";

import { DrilldownHeader } from "@/components/reports/drilldown-header";
import { ExportButtons } from "@/components/reports/report-toolbar";
import { ReportKpi } from "@/components/reports/report-kpi";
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
import type { TeacherReportRow } from "@/components/reports/teacher-table";

const th = "text-[11px] font-medium uppercase tracking-wide";
const thCenter = `text-center ${th}`;

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

const statusLabel: Record<string, string> = { present: "Present", late: "Late", absent: "Absent" };

/** Per-class submission detail row for the teacher drill-down. */
export interface TeacherClassRow {
  classId: string;
  className: string;
  sessionsHeld: number;
  onTime: number;
  rate: number | null;
}

/** Individual teacher report (F18 drill-down): own attendance, submission
 *  discipline, and the record for each assigned class. */
export function TeacherReport({
  teacher,
  classes,
  ownTimeline,
  schoolName,
  fromIso,
  toIso,
  isLoading,
  onBack,
}: {
  teacher: TeacherReportRow;
  classes: TeacherClassRow[];
  ownTimeline: Array<{ date: string; status: string }>;
  schoolName: string;
  fromIso: string;
  toIso: string;
  isLoading: boolean;
  onBack: () => void;
}) {
  const exportHeaders = ["Date", "Own status"];
  const exportRows = ownTimeline.map((e) => [e.date, statusLabel[e.status] ?? e.status]);

  return (
    <div className="space-y-5">
      <DrilldownHeader
        backLabel="All teachers"
        onBack={onBack}
        title={teacher.name}
        subtitle={`Teacher report · ${shortDate(fromIso)} – ${shortDate(toIso)}`}
        actions={
          <ExportButtons
            reportName="teacher-report"
            reportTitle={`${teacher.name} — Teacher Report`}
            schoolName={schoolName}
            fromIso={fromIso}
            toIso={toIso}
            headers={exportHeaders}
            rows={exportRows}
            summary={[
              { label: "Teacher", value: teacher.name },
              { label: "Attendance", value: pct(teacher.rate) },
              { label: "Assigned classes", value: String(teacher.assignedClasses) },
              { label: "Submissions", value: `${teacher.submissions} / ${teacher.expected}` },
              { label: "On-time", value: pct(teacher.onTimeRate) },
            ]}
          />
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ReportKpi
          label="Attendance Rate"
          value={pct(teacher.rate)}
          tone={teacher.lowAttendance ? "warn" : "default"}
          sub="Teacher's own attendance in range"
        />
        <ReportKpi label="Assigned Classes" value={String(teacher.assignedClasses)} sub="Active assignments" />
        <ReportKpi
          label="Submissions"
          value={`${teacher.submissions} / ${teacher.expected}`}
          sub="Sessions submitted vs expected"
        />
        <ReportKpi
          label="On-time Submissions"
          value={pct(teacher.onTimeRate)}
          tone={teacher.onTimeRate !== null && teacher.onTimeRate < 0.5 ? "warn" : "good"}
          sub="Submitted the same school day"
        />
      </div>

      <Card>
        <div className="px-(--card-spacing) pt-(--card-spacing)">
          <span className="text-base font-semibold text-ink-primary">Assigned Classes</span>
          <p className="mt-1 text-xs text-ink-muted">
            Submission discipline and class attendance for each class this teacher owns.
          </p>
        </div>
        <div className="px-(--card-spacing) pt-4 pb-(--card-spacing)">
          {isLoading ? (
            <p className="py-6 text-sm text-muted-foreground">Loading…</p>
          ) : classes.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No active class assignments.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                  <TableHead className={th}>Class</TableHead>
                  <TableHead className={thCenter}>Sessions</TableHead>
                  <TableHead className={thCenter}>On-time</TableHead>
                  <TableHead className={thCenter}>Class attendance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classes.map((c) => (
                  <TableRow key={c.classId}>
                    <TableCell>
                      <span className="inline-flex rounded-full border border-line bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-primary">
                        {c.className}
                      </span>
                    </TableCell>
                    <TableCell className="text-center tabular text-ink-secondary">{c.sessionsHeld}</TableCell>
                    <TableCell className="text-center tabular text-ink-secondary">{c.onTime}</TableCell>
                    <TableCell className="text-center tabular text-ink-primary">{pct(c.rate)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>

      <Card>
        <div className="px-(--card-spacing) pt-(--card-spacing)">
          <span className="text-base font-semibold text-ink-primary">Own Attendance by Day</span>
          <p className="mt-1 text-xs text-ink-muted">
            Teacher attendance records, newest first.
          </p>
        </div>
        <div className="px-(--card-spacing) pt-4 pb-(--card-spacing)">
          {isLoading ? (
            <p className="py-6 text-sm text-muted-foreground">Loading…</p>
          ) : ownTimeline.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              No teacher attendance recorded in this range.
            </p>
          ) : (
            <ol className="divide-y divide-line">
              {ownTimeline.map((entry, i) => (
                <li key={`${entry.date}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="w-20 text-sm tabular text-ink-primary">{shortDate(entry.date)}</span>
                  <Badge
                    className={cn(
                      "px-2 py-0.5 text-[11px] font-semibold",
                      entry.status === "present" &&
                        "border-transparent bg-status-present-bg text-status-present-text hover:bg-status-present-bg",
                      entry.status === "late" &&
                        "border-transparent bg-status-pending-bg text-status-pending-text hover:bg-status-pending-bg",
                      entry.status === "absent" &&
                        "border-transparent bg-status-absent-bg text-status-absent-text hover:bg-status-absent-bg",
                    )}
                  >
                    {statusLabel[entry.status] ?? entry.status}
                  </Badge>
                </li>
              ))}
            </ol>
          )}
        </div>
      </Card>
    </div>
  );
}
