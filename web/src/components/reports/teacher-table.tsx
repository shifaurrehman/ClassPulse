"use client";

import { shortDate } from "@classpulse/shared";
import { ChevronRightIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/** All-teachers row: own attendance (ReportRow) + submission discipline. */
export interface TeacherReportRow {
  id: string;
  name: string;
  present: number;
  late: number;
  absent: number;
  rate: number | null;
  lastRecorded: string | null;
  lowAttendance: boolean;
  /** Currently-assigned classes. */
  assignedClasses: number;
  /** Sessions submitted by their classes in range / expected (school days × classes). */
  submissions: number;
  expected: number;
  onTimeRate: number | null;
}

const th = "text-[11px] font-medium uppercase tracking-wide";
const thCenter = `text-center ${th}`;

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  const letters = `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`;
  return (letters || "?").toUpperCase();
}

/** All-teachers report (F18): attendance + submission discipline, one row per
 *  teacher; rows drill into the individual teacher report. */
export function TeacherTable({
  rows,
  isLoading,
  onRowClick,
  onVisibleRowsChange,
}: {
  rows: TeacherReportRow[];
  isLoading: boolean;
  onRowClick?: (row: TeacherReportRow) => void;
  /** Reports the filtered rows upward so exports match what is on screen. */
  onVisibleRowsChange?: (visible: TeacherReportRow[]) => void;
}) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const visible = rows.filter((r) => !query || r.name.toLowerCase().includes(query));

  useEffect(() => {
    onVisibleRowsChange?.(visible);
  }, [visible, onVisibleRowsChange]);

  return (
    <Card>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-(--card-spacing) pt-(--card-spacing)">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold text-ink-primary">Teacher Report</span>
          <span className="rounded-full border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-muted">
            Sorted: best attendance first
          </span>
        </div>
        <div className="relative w-full sm:w-56">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
          />
          <Input
            aria-label="Search teachers by name"
            className="pl-9"
            placeholder="Search name…"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="px-(--card-spacing) pt-4 pb-(--card-spacing)">
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading…</p>
        ) : visible.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            {rows.length === 0
              ? "No teacher attendance or assignments recorded in this range."
              : "No teachers match the current filters."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                <TableHead className={th}>Teacher</TableHead>
                <TableHead className={thCenter}>Present</TableHead>
                <TableHead className={thCenter}>Late</TableHead>
                <TableHead className={thCenter}>Absent</TableHead>
                <TableHead className={thCenter}>Attendance rate</TableHead>
                <TableHead className={thCenter}>Classes</TableHead>
                <TableHead className={thCenter}>Submissions</TableHead>
                <TableHead className={thCenter}>On-time</TableHead>
                <TableHead className={thCenter}>Last recorded</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((r) => (
                <TableRow
                  key={r.id}
                  className={onRowClick ? "cursor-pointer" : undefined}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                >
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-text">
                        {initialsOf(r.name)}
                      </span>
                      <span className="flex flex-col items-start">
                        <span className="font-medium text-ink-primary">
                          {r.name}
                          {onRowClick && (
                            <ChevronRightIcon
                              aria-hidden="true"
                              className="ml-1 inline size-3.5 text-ink-muted"
                            />
                          )}
                        </span>
                        {r.lowAttendance && (
                          <Badge className="border-transparent bg-status-pending-bg px-1.5 py-0 text-[10px] text-status-pending-text hover:bg-status-pending-bg">
                            Below 90%
                          </Badge>
                        )}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center tabular text-status-present-text">{r.present}</TableCell>
                  <TableCell className="text-center tabular text-status-pending-text">{r.late}</TableCell>
                  <TableCell className="text-center tabular text-status-absent-text">{r.absent}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-center gap-2">
                      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-subtle">
                        <span
                          className={cn(
                            "block h-full rounded-full",
                            r.lowAttendance ? "bg-status-pending-text" : "bg-brand",
                          )}
                          style={{ width: `${r.rate === null ? 0 : Math.round(r.rate * 100)}%` }}
                        />
                      </span>
                      <span className="w-10 text-center tabular text-ink-primary">{pct(r.rate)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center tabular text-ink-secondary">{r.assignedClasses}</TableCell>
                  <TableCell className="text-center tabular text-ink-secondary">
                    <span className="tabular">{r.submissions}</span>
                    <span className="text-ink-muted"> / {r.expected}</span>
                  </TableCell>
                  <TableCell className="text-center tabular">
                    {r.onTimeRate === null ? (
                      <span className="text-ink-muted">—</span>
                    ) : (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular",
                          r.onTimeRate >= 0.9
                            ? "bg-status-present-bg text-status-present-text"
                            : r.onTimeRate >= 0.5
                              ? "bg-status-pending-bg text-status-pending-text"
                              : "bg-status-absent-bg text-status-absent-text",
                        )}
                      >
                        {pct(r.onTimeRate)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-center tabular text-ink-secondary">
                    {r.lastRecorded ? shortDate(r.lastRecorded) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-muted">
          <span>
            Showing <span className="tabular">{visible.length}</span> of{" "}
            <span className="tabular">{rows.length}</span> teacher{rows.length === 1 ? "" : "s"}
          </span>
          <span>
            Submissions: sessions their classes submitted / expected (school days × assigned classes)
          </span>
        </div>
      </div>
    </Card>
  );
}
