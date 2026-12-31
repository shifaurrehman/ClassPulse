"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
  ATTENDANCE_STATUS_META,
  cycleStatus,
  parseClassPulseError,
  schoolToday,
  statusFor,
  type AttendanceDraft,
  type AttendanceStatus,
} from "@classpulse/shared";

import { cn } from "cn";

import { SessionDetail } from "@/components/attendance/session-detail";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useMyTeacherAssignments,
  useRoster,
  useSessionIdForClassDate,
  useSubmitAttendance,
} from "@/lib/api";
import { useSchoolStore } from "@/lib/school-store";

const EMPTY_DRAFT: AttendanceDraft = {};

const statusClasses: Record<AttendanceStatus, string> = {
  present: "bg-status-present-bg text-status-present-text",
  absent: "bg-status-absent-bg text-status-absent-text",
  late: "bg-status-pending-bg text-status-pending-text",
};

/** F12 on web (AD-25 platform parity): assigned Teachers submit one class's
 *  attendance for the school-local today — the roster defaults present
 *  (AR-03), clicking a status cycles present → absent → late, and the submit
 *  is one atomic RPC call (AR-04). Mirrors the mobile screen's semantics,
 *  including the already-submitted read-only state (AR-05) and the billing
 *  gate (`school_blocked` surfaces via the toast + the shell banner). */
export function TakeAttendancePanel({ schoolId }: { schoolId: string }) {
  const timezone = useSchoolStore((s) => s.active?.timezone ?? "UTC");
  const today = schoolToday(timezone);
  const assignments = useMyTeacherAssignments(schoolId);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const roster = useRoster(schoolId, selectedClassId);
  const submittedSessionId = useSessionIdForClassDate(schoolId, selectedClassId, today);
  const submit = useSubmitAttendance(schoolId);

  const selectedAssignment = (assignments.data ?? []).find(
    (a) => a.class_id === selectedClassId,
  );

  // The draft is class-scoped: switching classes starts fresh, and unmarked
  // students default to present (AR-03) via statusFor — so no seeding effect
  // is needed. (Same semantics as the mobile screen's seeded-all-present.)
  const [draft, setDraft] = useState<{ classId: string | null; statuses: AttendanceDraft }>({
    classId: null,
    statuses: {},
  });
  const activeDraft = useMemo(
    () => (draft.classId === selectedClassId ? draft.statuses : EMPTY_DRAFT),
    [draft, selectedClassId],
  );

  const cycle = (studentId: string) => {
    setDraft((current) => ({
      classId: selectedClassId,
      statuses: cycleStatus(
        current.classId === selectedClassId ? current.statuses : {},
        studentId,
      ),
    }));
  };

  const exceptions = useMemo(
    () =>
      (roster.data ?? []).filter(
        (enrollment) => statusFor(activeDraft, enrollment.student_id) !== "present",
      ).length,
    [activeDraft, roster.data],
  );

  if (assignments.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading assigned classes…</p>;
  }
  if (assignments.error) {
    return (
      <p className="text-sm text-muted-foreground">
        {parseClassPulseError(assignments.error).message}
      </p>
    );
  }
  if ((assignments.data ?? []).length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">
            No classes are assigned to you in this School.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Already submitted for today (AR-05): read-only drill-down.
  if (selectedClassId && submittedSessionId.data) {
    return (
      <SessionDetail
        schoolId={schoolId}
        sessionId={submittedSessionId.data}
        onClose={() => setSelectedClassId(null)}
      />
    );
  }

  const onSubmit = () => {
    if (!selectedClassId || !roster.data?.length) return;
    submit.mutate(
      {
        class_id: selectedClassId,
        session_date: today,
        records: roster.data.map((enrollment) => ({
          student_id: enrollment.student_id,
          status: statusFor(activeDraft, enrollment.student_id),
        })),
      },
      {
        onSuccess: (result) =>
          toast.success(
            `Saved: ${result.present} present, ${result.absent} absent, ${result.late} late.`,
          ),
        onError: (err) => toast.error(parseClassPulseError(err).message),
      },
    );
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your classes · {today}</CardTitle>
          <CardDescription>
            Submission covers the school-local today (AR-08) and your active
            assignments only (AR-07).
          </CardDescription>
        </CardHeader>
        <CardContent className="pb-(--card-spacing)">
          <div className="flex flex-wrap gap-2">
            {(assignments.data ?? []).map((assignment) => (
              <button
                key={assignment.id}
                type="button"
                aria-pressed={assignment.class_id === selectedClassId}
                onClick={() => setSelectedClassId(assignment.class_id)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                  assignment.class_id === selectedClassId
                    ? "border-brand/40 bg-brand-soft text-brand-text"
                    : "border-line text-ink-secondary hover:bg-subtle hover:text-ink-primary",
                )}
              >
                {assignment.class?.name ?? "Class"}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {selectedClassId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {selectedAssignment?.class?.name ?? "Class"} · roster
            </CardTitle>
            <CardDescription>
              Everyone defaults to present — mark the exceptions, then submit.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pb-(--card-spacing)">
            {roster.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading active roster…</p>
            ) : null}
            {roster.error ? (
              <p className="text-sm text-muted-foreground">
                {parseClassPulseError(roster.error).message}
              </p>
            ) : null}
            {!roster.isLoading && !roster.error && !roster.data?.length ? (
              <p className="text-sm text-muted-foreground">
                There are no active students in this class.
              </p>
            ) : null}
            {roster.data?.length ? (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead className="w-32 text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {roster.data.map((enrollment) => {
                      const status = statusFor(activeDraft, enrollment.student_id);
                      const name = enrollment.student?.full_name ?? "Student";
                      return (
                        <TableRow key={enrollment.id}>
                          <TableCell className="font-medium">{name}</TableCell>
                          <TableCell className="text-right">
                            <button
                              type="button"
                              aria-label={`${name}: ${ATTENDANCE_STATUS_META[status].label}. Tap to change status.`}
                              onClick={() => cycle(enrollment.student_id)}
                              className={cn(
                                // min-h-9: this is the most-tapped control in the
                                // product (once per student per day) — 24px pills
                                // were the bare WCAG floor, not a comfortable
                                // phone target.
                                "min-h-9 min-w-16 rounded-md px-3 text-xs font-semibold transition-colors",
                                statusClasses[status],
                              )}
                            >
                              {ATTENDANCE_STATUS_META[status].label}
                            </button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                <div className="flex items-center gap-3">
                  <Button
                    onClick={onSubmit}
                    disabled={
                      submit.isPending ||
                      roster.isLoading ||
                      !!roster.error ||
                      !roster.data?.length ||
                      submittedSessionId.isLoading
                    }
                  >
                    {submit.isPending ? "Submitting…" : "Submit attendance"}
                  </Button>
                  {exceptions > 0 && (
                    <span className="text-xs text-ink-muted">
                      <span className="tabular">{exceptions}</span> exception
                      {exceptions === 1 ? "" : "s"} marked
                    </span>
                  )}
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      )}
    </div>
  );
}