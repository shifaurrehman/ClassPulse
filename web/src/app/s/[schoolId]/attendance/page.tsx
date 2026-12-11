"use client";

import { Suspense, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  addDays,
  ATTENDANCE_STATUS_META,
  parseClassPulseError,
  qk,
  schoolToday,
  type AttendanceStatus,
} from "@classpulse/shared";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  useAttendanceSession,
  useDaySummary,
  useHistory,
  useSessionIdForClassDate,
} from "@/lib/api";
import { TeacherAttendancePanel } from "@/components/attendance/teacher-attendance-panel";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSchoolStore } from "@/lib/school-store";

const attendanceStatusClasses: Record<AttendanceStatus, string> = {
  present: "bg-status-present-bg text-status-present-text",
  absent: "bg-status-absent-bg text-status-absent-text",
  late: "bg-status-pending-bg text-status-pending-text",
};

function SessionDetail({
  schoolId,
  sessionId,
  onClose,
}: {
  schoolId: string;
  sessionId: string;
  onClose: () => void;
}) {
  const detail = useAttendanceSession(schoolId, sessionId);
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();
  const isPrincipal = useSchoolStore((s) => s.active?.role === "principal");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});
  const [note, setNote] = useState("");

  const correct = useMutation({
    mutationFn: async () => {
      const records = Object.entries(draft).map(([record_id, status]) => ({
        record_id,
        status,
      }));
      if (records.length === 0) throw new Error("Change at least one status first.");
      const { error } = await supabase.rpc("correct_attendance", {
        p_session_id: sessionId,
        p_records: records,
        p_note: note.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).session(sessionId) });
      // Prefix-match summary(date) + trend(...) in one call (session covered above).
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
      toast.success("Correction saved (audited).");
      setEditing(false);
      setDraft({});
      setNote("");
    },
    onError: (err) =>
      toast.error(
        err instanceof Error && err.message.startsWith("Change")
          ? err.message
          : parseClassPulseError(err).message,
      ),
  });

  if (detail.isLoading) return <p className="text-sm text-muted-foreground">Loading session…</p>;
  if (!detail.data) return <p className="text-sm text-muted-foreground">Session not found.</p>;

  const { session, records } = detail.data;
  const dirtyCount = Object.keys(draft).length;

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-base">
            {session.class?.name ?? "Class"} · {session.session_date}
          </CardTitle>
          <CardDescription>
            Submitted {new Date(session.submitted_at).toLocaleString()}
            {session.last_corrected_at &&
              ` · last corrected ${new Date(session.last_corrected_at).toLocaleString()}`}
          </CardDescription>
        </div>
        <div className="flex gap-2">
          {isPrincipal && !editing && (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              Correct
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>Status</TableHead>
              {editing && <TableHead>Change to</TableHead>}
              <TableHead className="text-right">Correction</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map((r) => {
              const pending = draft[r.id];
              return (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.student?.full_name ?? "—"}</TableCell>
                  <TableCell>
                    <span className={`rounded-md px-2 py-1 text-xs font-medium ${attendanceStatusClasses[r.status]}`}>
                      {pending ? (
                        <s className="opacity-60">{ATTENDANCE_STATUS_META[r.status].label}</s>
                      ) : (
                        ATTENDANCE_STATUS_META[r.status].label
                      )}
                    </span>
                  </TableCell>
                  {editing && (
                    <TableCell>
                      <Select
                        value={pending ?? r.status}
                        onValueChange={(v) =>
                          setDraft((d) => {
                            const next = { ...d };
                            if (v === r.status) delete next[r.id];
                            else next[r.id] = v as AttendanceStatus;
                            return next;
                          })
                        }
                      >
                        <SelectTrigger size="sm" className="w-28">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(["present", "absent", "late"] as const).map((s) => (
                            <SelectItem key={s} value={s}>
                              {ATTENDANCE_STATUS_META[s].label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  )}
                  <TableCell className="text-right text-xs text-muted-foreground">
                    {r.corrected_at
                      ? `${new Date(r.corrected_at).toLocaleDateString()}${r.correction_note ? ` · “${r.correction_note}”` : ""}`
                      : "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {editing && (
          <div className="space-y-2 rounded-md border p-3">
            <div className="space-y-1">
              <Label htmlFor="correction-note">Correction note (optional)</Label>
              <Textarea
                id="correction-note"
                rows={2}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Parent called — arrived late"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditing(false);
                  setDraft({});
                  setNote("");
                }}
              >
                Cancel
              </Button>
              <Button size="sm" disabled={correct.isPending || dirtyCount === 0} onClick={() => correct.mutate()}>
                {correct.isPending
                  ? "Saving…"
                  : `Save correction${dirtyCount ? ` (${dirtyCount})` : ""}`}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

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
          Day overview, session details and corrections.
        </p>
      </div>

      <Tabs defaultValue="day">
        <TabsList>
          <TabsTrigger value="day">Day view</TabsTrigger>
          {canTakeTeacherAttendance && <TabsTrigger value="teachers">Teachers</TabsTrigger>}
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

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
