"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  ATTENDANCE_STATUS_META,
  parseClassPulseError,
  qk,
  type AttendanceStatus,
} from "@classpulse/shared";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { useAttendanceSession } from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSchoolStore } from "@/lib/school-store";

const attendanceStatusClasses: Record<AttendanceStatus, string> = {
  present: "bg-status-present-bg text-status-present-text",
  absent: "bg-status-absent-bg text-status-absent-text",
  late: "bg-status-pending-bg text-status-pending-text",
};

/** Submitted-session drill-down with the Principal's correction flow (F15).
 *  Teachers open it read-only — the Correct button renders for principals
 *  only (AR-06); the RPC guard remains the real boundary. */
export function SessionDetail({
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