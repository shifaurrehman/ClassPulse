"use client";

import type { StudentDayEntry } from "@classpulse/shared";
import { shortDate } from "@classpulse/shared";

import { DrilldownHeader } from "@/components/reports/drilldown-header";
import { ExportButtons } from "@/components/reports/report-toolbar";
import { ReportKpi } from "@/components/reports/report-kpi";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

const statusLabel: Record<string, string> = { present: "Present", late: "Late", absent: "Absent" };

function StatusChip({ status }: { status: string }) {
  const label = statusLabel[status] ?? status;
  const tone =
    status === "present"
      ? "border-transparent bg-status-present-bg text-status-present-text hover:bg-status-present-bg"
      : status === "late"
        ? "border-transparent bg-status-pending-bg text-status-pending-text hover:bg-status-pending-bg"
        : "border-transparent bg-status-absent-bg text-status-absent-text hover:bg-status-absent-bg";
  return <Badge className={`px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{label}</Badge>;
}

/** Individual student report (F18 drill-down): summary KPIs + the
 *  day-by-day attendance timeline. The PDF (summary header + daily log) is
 *  the parent-shareable artifact. */
export function StudentReport({
  studentName,
  className,
  present,
  late,
  absent,
  rate,
  lowAttendance,
  timeline,
  schoolName,
  fromIso,
  toIso,
  isLoading,
  onBack,
}: {
  studentName: string;
  className: string;
  present: number;
  late: number;
  absent: number;
  rate: number | null;
  lowAttendance: boolean;
  timeline: StudentDayEntry[];
  schoolName: string;
  fromIso: string;
  toIso: string;
  isLoading: boolean;
  onBack: () => void;
}) {
  const exportHeaders = ["Date", "Class", "Status"];
  const exportRows = timeline.map((e) => [e.date, e.className, statusLabel[e.status] ?? e.status]);

  return (
    <div className="space-y-5">
      <DrilldownHeader
        backLabel="All students"
        onBack={onBack}
        title={studentName}
        subtitle={`Student report · ${className} · ${shortDate(fromIso)} – ${shortDate(toIso)}`}
        actions={
          <ExportButtons
            reportName="student-report"
            reportTitle={`${studentName} — Attendance Report`}
            schoolName={schoolName}
            fromIso={fromIso}
            toIso={toIso}
            headers={exportHeaders}
            rows={exportRows}
            summary={[
              { label: "Student", value: studentName },
              { label: "Class", value: className },
              { label: "Attendance", value: pct(rate) },
              { label: "Present", value: String(present) },
              { label: "Late", value: String(late) },
              { label: "Absent", value: String(absent) },
              ...(lowAttendance ? [{ label: "Flag", value: "Below 90% threshold" }] : []),
            ]}
            pdfPrimary
          />
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ReportKpi
          label="Attendance Rate"
          value={pct(rate)}
          tone={lowAttendance ? "warn" : "good"}
          sub={lowAttendance ? "Below the 90% threshold" : "At or above the 90% threshold"}
        />
        <ReportKpi label="Present" value={String(present)} tone="good" sub="Includes late arrivals" />
        <ReportKpi label="Late" value={String(late)} tone="warn" sub="Counts toward present rate" />
        <ReportKpi label="Absent" value={String(absent)} tone={lowAttendance && absent > 0 ? "warn" : "default"} sub="Days missed in range" />
      </div>

      <Card>
        <div className="px-(--card-spacing) pt-(--card-spacing)">
          <span className="text-base font-semibold text-ink-primary">Attendance by Day</span>
          <p className="mt-1 text-xs text-ink-muted">
            Every recorded session for {studentName}, newest first.
          </p>
        </div>
        <div className="px-(--card-spacing) pt-4 pb-(--card-spacing)">
          {isLoading ? (
            <p className="py-6 text-sm text-muted-foreground">Loading…</p>
          ) : timeline.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              No attendance recorded in this range.
            </p>
          ) : (
            <ol className="divide-y divide-line">
              {timeline.map((entry, i) => (
                <li key={`${entry.date}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="flex items-center gap-3">
                    <span className="w-20 text-sm tabular text-ink-primary">{shortDate(entry.date)}</span>
                    <span className="rounded-full border border-line bg-subtle px-2 py-0.5 text-xs text-ink-secondary">
                      {entry.className}
                    </span>
                  </span>
                  <StatusChip status={entry.status} />
                </li>
              ))}
            </ol>
          )}
        </div>
      </Card>
    </div>
  );
}
