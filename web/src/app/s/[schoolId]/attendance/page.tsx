"use client";

import { Suspense, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";

import { addDays, schoolToday } from "@classpulse/shared";

import { SessionDetail } from "@/components/attendance/session-detail";
import { TakeAttendancePanel } from "@/components/attendance/take-attendance-panel";
import { TeacherAttendancePanel } from "@/components/attendance/teacher-attendance-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDaySummary, useHistory, useSessionIdForClassDate } from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";

/** Resolve then render a session by (classId, date) — day-view drill-down. */
function SessionByClassDate({
  schoolId,
  classId,
  isoDate,
  onClose,
}: {
  schoolId: string;
  classId: string;
  isoDate: string;
  onClose: () => void;
}) {
  const q = useSessionIdForClassDate(schoolId, classId, isoDate);
  if (q.isLoading) return <p className="text-sm text-muted-foreground">Loading session…</p>;
  if (!q.data) {
    return (
      <Card>
        <CardContent className="flex items-center justify-between py-4 text-sm text-muted-foreground">
          Session not found.
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </CardContent>
      </Card>
    );
  }
  return (
    <SessionDetail schoolId={schoolId} sessionId={q.data} onClose={onClose} />
  );
}

function AttendanceContent() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const params = useSearchParams();
  const timezone = useSchoolStore((s) => s.active?.timezone ?? "UTC");
  const today = schoolToday(timezone);
  const role = useSchoolStore((s) => s.active?.role);
  const canTakeTeacherAttendance = role === "principal" || role === "vice_principal";
  // AD-25: teachers get the submission tab as their default view.
  const isTeacher = role === "teacher";
  const [date, setDate] = useState(params.get("date") ?? today);
  const [range, setRange] = useState({ from: addDays(today, -6), to: today });
  const sessionParam = params.get("session");
  const [openSession, setOpenSession] = useState<string | null>(sessionParam);
  const [openByClass, setOpenByClass] = useState<{ classId: string; date: string } | null>(null);

  const summary = useDaySummary(schoolId, date);
  const history = useHistory(schoolId, range.from, range.to);

  const rows = useMemo(() => {
    const all = summary.data ?? [];
    return [...all.filter((r) => !r.is_submitted), ...all.filter((r) => r.is_submitted)];
  }, [summary.data]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Attendance</h1>
        <p className="text-sm text-muted-foreground">
          {isTeacher
            ? "Submit today&apos;s attendance for your classes — plus the day overview and history."
            : "Day overview, session details and corrections."}
        </p>
      </div>

      <Tabs defaultValue={isTeacher ? "submit" : "day"}>
        <TabsList>
          {isTeacher && <TabsTrigger value="submit">Take attendance</TabsTrigger>}
          <TabsTrigger value="day">Day view</TabsTrigger>
          {canTakeTeacherAttendance && <TabsTrigger value="teachers">Teachers</TabsTrigger>}
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        {isTeacher && (
          <TabsContent value="submit" className="space-y-4">
            <TakeAttendancePanel schoolId={schoolId} />
          </TabsContent>
        )}

        <TabsContent value="day" className="space-y-4">
          <div className="flex items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="att-date">Date</Label>
              <Input
                id="att-date"
                type="date"
                className="w-44"
                value={date}
                max={today}
                onChange={(e) => setDate(e.target.value || today)}
              />
            </div>
          </div>

          <Card>
            <CardContent className="pt-6">
              {summary.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active classes.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Class</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Roster</TableHead>
                      <TableHead className="text-right">Present</TableHead>
                      <TableHead className="text-right">Absent</TableHead>
                      <TableHead className="text-right">Late</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow
                        key={row.class_id}
                        className={row.is_submitted ? "cursor-pointer" : undefined}
                        onClick={() =>
                          row.is_submitted && setOpenByClass({ classId: row.class_id, date })
                        }
                      >
                        <TableCell className="font-medium">{row.class_name}</TableCell>
                        <TableCell>
                          {row.is_submitted ? (
                            <Badge className="border-transparent bg-status-present-bg text-status-present-text hover:bg-status-present-bg">
                              Submitted
                            </Badge>
                          ) : (
                            <Badge className="border-transparent bg-status-pending-bg text-status-pending-text hover:bg-status-pending-bg">
                              Not submitted
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{row.total_students ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums text-status-present-text">{row.present_count ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums text-status-absent-text">{row.absent_count ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums text-status-pending-text">{row.late_count ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {openByClass ? (
            <SessionByClassDate
              schoolId={schoolId}
              classId={openByClass.classId}
              isoDate={openByClass.date}
              onClose={() => setOpenByClass(null)}
            />
          ) : openSession ? (
            <SessionDetail
              schoolId={schoolId}
              sessionId={openSession}
              onClose={() => setOpenSession(null)}
            />
          ) : null}
        </TabsContent>

        {canTakeTeacherAttendance && (
          <TabsContent value="teachers" className="space-y-4">
            <TeacherAttendancePanel schoolId={schoolId} today={today} timeZone={timezone} />
          </TabsContent>
        )}

        <TabsContent value="history" className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="hist-from">From</Label>
              <Input
                id="hist-from"
                type="date"
                className="w-40"
                value={range.from}
                onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="hist-to">To</Label>
              <Input
                id="hist-to"
                type="date"
                className="w-40"
                value={range.to}
                onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
              />
            </div>
          </div>

          <Card>
            <CardContent className="pt-6">
              {history.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : (history.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No submitted sessions in this range.
                </p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {(history.data ?? []).map((s) => (
                    <li key={s.id}>
                      <button
                        className="flex w-full items-center justify-between rounded-md border px-3 py-2 hover:bg-accent"
                        onClick={() => setOpenSession(s.id)}
                      >
                        <span>
                          {s.class?.name ?? "Class"} · {s.session_date}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          submitted {new Date(s.submitted_at).toLocaleDateString()}
                          {s.last_corrected_at ? " · corrected" : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {openSession && (
            <SessionDetail
              schoolId={schoolId}
              sessionId={openSession}
              onClose={() => setOpenSession(null)}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function AttendancePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <AttendanceContent />
    </Suspense>
  );
}
