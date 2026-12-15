"use client";

import type { ClassRow } from "@classpulse/shared";
import { shortDate } from "@classpulse/shared";
import { ChevronRightIcon } from "lucide-react";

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

import { cn } from "cn";

const th = "text-[11px] font-medium uppercase tracking-wide";
const thCenter = `text-center ${th}`;

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

/** All-classes comparison table (F18 "class comparison") — one row per class,
 *  most attention first; rows drill into the individual class report. */
export function ClassTable({
  rows,
  isLoading,
  onRowClick,
}: {
  rows: ClassRow[];
  isLoading: boolean;
  onRowClick?: (row: ClassRow) => void;
}) {
  return (
    <Card>
      <div className="px-(--card-spacing) pt-(--card-spacing)">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold text-ink-primary">Class Comparison</span>
          <span className="rounded-full border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-muted">
            Sorted: most attention first
          </span>
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Click a class for its full report — per-student breakdown and session log.
        </p>
      </div>

      <div className="px-(--card-spacing) pt-4 pb-(--card-spacing)">
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">No active classes yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                <TableHead className={th}>Class</TableHead>
                <TableHead className={thCenter}>Roster</TableHead>
                <TableHead className={thCenter}>Sessions</TableHead>
                <TableHead className={thCenter}>Present</TableHead>
                <TableHead className={thCenter}>Late</TableHead>
                <TableHead className={thCenter}>Absent</TableHead>
                <TableHead className={thCenter}>Attendance rate</TableHead>
                <TableHead className={thCenter}>Flagged</TableHead>
                <TableHead className={thCenter}>Last recorded</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow
                  key={r.classId}
                  className={onRowClick ? "cursor-pointer" : undefined}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                >
                  <TableCell>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-flex rounded-full border border-line bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-primary">
                        {r.className}
                      </span>
                      {r.rate === null && (
                        <Badge className="border-transparent bg-status-absent-bg px-1.5 py-0 text-[10px] text-status-absent-text hover:bg-status-absent-bg">
                          No sessions
                        </Badge>
                      )}
                      {onRowClick && (
                        <ChevronRightIcon aria-hidden="true" className="size-3.5 text-ink-muted" />
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-center tabular text-ink-secondary">{r.rosterSize}</TableCell>
                  <TableCell className="text-center tabular text-ink-secondary">{r.sessionsHeld}</TableCell>
                  <TableCell className="text-center tabular text-status-present-text">{r.present}</TableCell>
                  <TableCell className="text-center tabular text-status-pending-text">{r.late}</TableCell>
                  <TableCell className="text-center tabular text-status-absent-text">{r.absent}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-center gap-2">
                      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-subtle">
                        <span
                          className={cn(
                            "block h-full rounded-full",
                            r.rate !== null && r.rate < 0.9 ? "bg-status-pending-text" : "bg-brand",
                          )}
                          style={{ width: `${r.rate === null ? 0 : Math.round(r.rate * 100)}%` }}
                        />
                      </span>
                      <span className="w-10 text-center tabular text-ink-primary">{pct(r.rate)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    {r.flaggedStudents > 0 ? (
                      <span className="rounded-full bg-status-pending-bg px-2 py-0.5 text-[11px] font-semibold tabular text-status-pending-text">
                        {r.flaggedStudents}
                      </span>
                    ) : (
                      <span className="text-center tabular text-ink-muted">0</span>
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
            <span className="tabular">{rows.length}</span> active class
            {rows.length === 1 ? "" : "es"} in this school
          </span>
          <span>Flagged = enrolled students below 90% in range</span>
        </div>
      </div>
    </Card>
  );
}
