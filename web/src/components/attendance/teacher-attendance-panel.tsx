"use client";

import {
  humanDate,
  parseClassPulseError,
  qk,
  type AttendanceStatus,
} from "@classpulse/shared";
import { CheckCheckIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMembers, useSubmitTeacherAttendance, useTeacherAttendance } from "@/lib/api";

const STATUSES: AttendanceStatus[] = ["present", "late", "absent"];

const statusClasses: Record<AttendanceStatus, string> = {
  present: "bg-status-present-bg text-status-present-text",
  late: "bg-status-pending-bg text-status-pending-text",
  absent: "bg-status-absent-bg text-status-absent-text",
};

const statusIdle = "bg-transparent text-ink-muted hover:bg-subtle";

/** Attendance → Teachers tab (AD-18/AD-19): one submission per School per day,
 *  taken by a vice principal or the principal. */
export function TeacherAttendancePanel({
  schoolId,
  today,
  timeZone,
}: {
  schoolId: string;
  today: string;
  timeZone: string;
}) {
  const members = useMembers(schoolId);
  const attendance = useTeacherAttendance(schoolId, today);
  const submit = useSubmitTeacherAttendance(schoolId, today);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});

  const roster = useMemo(
    () => (members.data ?? []).filter((m) => m.role === "teacher"),
    [members.data],
  );

  const dirty = Object.keys(draft).length;

  if (attendance.isLoading || members.isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Teacher attendance</CardTitle>
          <CardDescription>{humanDate(today)} · one submission per day</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 pb-(--card-spacing)">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  // Read-only: today's submission exists (immutable — AD-19).
  if (attendance.data) {
    const time = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
    }).format(new Date(attendance.data.session.submitted_at));
    return (
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Teacher attendance</CardTitle>
            <CardDescription>
              Submitted {humanDate(attendance.data.session.session_date)} at {time} — immutable
              for the day.
            </CardDescription>
          </div>
          <Badge className="border-transparent bg-status-present-bg text-status-present-text hover:bg-status-present-bg">
            <CheckCheckIcon aria-hidden="true" className="mr-1 size-3.5" />
            Submitted
          </Badge>
        </CardHeader>
        <CardContent className="pb-(--card-spacing)">
          {attendance.data.records.length === 0 ? (
            <p className="text-sm text-muted-foreground">No teachers on the roster that day.</p>
          ) : (
            <ul className="divide-y divide-(--border)">
              {attendance.data.records.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2.5">
                  <span className="text-sm">
                    {r.membership?.profile?.display_name ?? r.membership?.profile?.email ?? "Teacher"}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-medium capitalize",
                      statusClasses[r.status],
                    )}
                  >
                    {r.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    );
  }

  // Submission form: full roster defaulted present, exceptions toggled.
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Teacher attendance</CardTitle>
        <CardDescription>
          {humanDate(today)} · everyone defaults to present — mark exceptions, then submit.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 pb-(--card-spacing)">
        {roster.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No teachers in this School yet — invite one under Teachers.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-(--border)">
              {roster.map((m) => {
                const current = draft[m.id] ?? "present";
                return (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="text-sm">
                      {m.profile?.display_name ?? m.profile?.email ?? "Teacher"}
                    </span>
                    <span className="flex overflow-hidden rounded-md border border-line">
                      {STATUSES.map((status) => (
                        <button
                          key={status}
                          type="button"
                          aria-pressed={current === status}
                          onClick={() =>
                            setDraft((d) =>
                              status === "present" && d[m.id] !== undefined
                                ? (() => {
                                    const { [m.id]: _drop, ...rest } = d;
                                    void _drop;
                                    return rest;
                                  })()
                                : { ...d, [m.id]: status },
                            )
                          }
                          className={cn(
                            "px-2.5 py-1 text-xs font-medium capitalize transition-colors",
                            current === status ? statusClasses[status] : statusIdle,
                          )}
                        >
                          {status}
                        </button>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center gap-3">
              <Button
                onClick={() =>
                  submit.mutate(
                    roster.map((m) => ({ membership_id: m.id, status: draft[m.id] ?? "present" })),
                    {
                      onSuccess: () => toast.success("Teacher attendance submitted."),
                      onError: (err) => {
                        const parsed = parseClassPulseError(err);
                        if (parsed.code === "already_submitted") {
                          // Flip to the read-only submitted view (AD-19).
                          void queryClient.invalidateQueries({
                            queryKey: qk.school(schoolId).teacherAttendance(today),
                          });
                        }
                        toast.error(parsed.message);
                      },
                    },
                  )
                }
                disabled={submit.isPending}
              >
                {submit.isPending ? "Submitting…" : "Submit teacher attendance"}
              </Button>
              {dirty > 0 && (
                <span className="text-xs text-ink-muted">
                  <span className="tabular">{dirty}</span> exception{dirty === 1 ? "" : "s"} marked
                </span>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
