"use client";

import { shortDate } from "@classpulse/shared";
import { ChevronRightIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface ReportRow {
  id: string;
  name: string;
  /** Class name (students only). */
  group?: string;
  present: number;
  late: number;
  absent: number;
  rate: number | null;
  lastRecorded: string | null;
  lowAttendance: boolean;
}

const th = "text-[11px] font-medium uppercase tracking-wide";
const thCenter = `text-center ${th}`;

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  const letters = `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`;
  return (letters || "?").toUpperCase();
}

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

/** The one reports table (students or teachers) — entity-aware. */
export function ReportTable({
  entity,
  rows,
  classes,
  isLoading,
  onRowClick,
  onVisibleRowsChange,
  showClassFilter = true,
}: {
  entity: "students" | "teachers";
  rows: ReportRow[];
  /** Active classes for the filter dropdown (students only). */
  classes: Array<{ id: string; name: string }>;
  isLoading: boolean;
  /** Opens the row's drill-down report when provided. */
  onRowClick?: (row: ReportRow) => void;
  /** Reports the filtered rows upward so exports match what is on screen. */
  onVisibleRowsChange?: (visible: ReportRow[]) => void;
  /** Hide the class dropdown when the table is already scoped to one class. */
  showClassFilter?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");

  const query = search.trim().toLowerCase();
  const visible = rows.filter((r) => {
    if (query && !r.name.toLowerCase().includes(query)) return false;
    if (entity === "students" && classFilter !== "all" && r.group !== classFilter) return false;
    return true;
  });

  useEffect(() => {
    onVisibleRowsChange?.(visible);
  }, [visible, onVisibleRowsChange]);

  const isStudents = entity === "students";

  return (
    <Card>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-(--card-spacing) pt-(--card-spacing)">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold text-ink-primary">
            {isStudents ? "Student" : "Teacher"} Attendance Breakdown
          </span>
          <span className="rounded-full border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-muted">
            Sorted: {isStudents ? "Most at-risk first" : "Best first"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
            />
            <Input
              aria-label={`Search ${isStudents ? "students" : "teachers"} by name`}
              className="pl-9"
              placeholder="Search name…"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {isStudents && showClassFilter && (
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All classes</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.name}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="px-(--card-spacing) pt-4 pb-(--card-spacing)">
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading…</p>
        ) : visible.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            {rows.length === 0
              ? `No ${isStudents ? "student" : "teacher"} attendance recorded in this range.`
              : "No records match the current filters."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-subtle/60 hover:bg-subtle/60">
                <TableHead className={thCenter}>Date recorded</TableHead>
                <TableHead className={th}>{isStudents ? "Student" : "Teacher"}</TableHead>
                {isStudents && <TableHead className={thCenter}>Class</TableHead>}
                <TableHead className={thCenter}>Present</TableHead>
                <TableHead className={thCenter}>Late</TableHead>
                <TableHead className={thCenter}>Absent</TableHead>
                <TableHead className={thCenter}>Attendance rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((r) => (
                <TableRow
                  key={r.id}
                  className={onRowClick ? "cursor-pointer" : undefined}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                >
                  <TableCell className="text-center tabular text-ink-secondary">
                    {r.lastRecorded ? shortDate(r.lastRecorded) : "—"}
                  </TableCell>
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
                  {isStudents && (
                    <TableCell className="text-center">
                      <span className="inline-flex rounded-full border border-line bg-subtle px-2 py-0.5 text-xs text-ink-secondary">
                        {r.group ?? "—"}
                      </span>
                    </TableCell>
                  )}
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
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {/* Footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-muted">
          <span>
            Showing <span className="tabular">{visible.length}</span> of{" "}
            <span className="tabular">{rows.length}</span> record{rows.length === 1 ? "" : "s"}
          </span>
          <span>Late arrivals count toward present rate per school policy</span>
        </div>
      </div>
    </Card>
  );
}
