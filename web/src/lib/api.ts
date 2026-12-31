"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  isClassPulseCode,
  qk,
  submitAttendanceSchema,
  type ClassDaySummaryRow,
} from "@classpulse/shared";
import type {
  AcademicYear,
  AttendanceActivityItem,
  AttendanceRangeSession,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceTrend,
  AttendanceTrendPoint,
  SubmitAttendanceInput,
  SubmitAttendanceResult,
  SubmitTeacherAttendanceResult,
  TeacherAttendanceRangeSession,
  TeacherAttendanceRecord,
  TeacherAttendanceSession,
  AttendanceSession,
  Enrollment,
  FeeAssignment,
  FeeHead,
  FeeInvoiceRead,
  MembershipWithProfile,
  MembershipWithSchool,
  SchoolBillingStatus,
  SchoolClass,
  SchoolInvoice,
  SchoolInvitation,
  Student,
  TeacherAssignment,
} from "@classpulse/shared";
// Re-exported for existing consumers (F18 range read types live in shared).
export type { AttendanceRangeSession, TeacherAttendanceRangeSession } from "@classpulse/shared";

import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** All reads/writes go through supabase-js under RLS (API_CONTRACTS.md). */

export function useMySchools() {
  const { session } = useAuth();
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.schools,
    enabled: !!session,
    queryFn: async (): Promise<MembershipWithSchool[]> => {
      // F04: exactly the caller's memberships. RLS permits reading
      // co-memberships within a school (migration 00004), so the client
      // must scope the list to the session's own profile — without this
      // filter every co-member's row renders as a duplicate school card
      // carrying their role instead of the caller's.
      const { data, error } = await supabase
        .from("school_memberships")
        .select("id, school_id, profile_id, role, created_at, school:schools(id, name, timezone)")
        .eq("profile_id", session!.user.id)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as unknown as MembershipWithSchool[];
    },
  });
}

// ---------------------------------------------------------------------------
// School-side fees (F21 / AD-28, #97). Reads ride RLS (heads/assignments)
// and the canonical read-RPC (invoices); writes happen in the components'
// mutations (structure inserts/updates under office policies; issuing,
// payment recording, and the read-model through the three RPCs).

export function useFeeHeads(schoolId: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).feeHeads,
    enabled: !!schoolId,
    queryFn: async (): Promise<FeeHead[]> => {
      const { data, error } = await supabase
        .from("fee_heads")
        .select("*")
        .eq("school_id", schoolId)
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useFeeAssignments(schoolId: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).feeAssignments,
    enabled: !!schoolId,
    queryFn: async (): Promise<FeeAssignment[]> => {
      const { data, error } = await supabase
        .from("fee_assignments")
        .select("*, head:fee_heads(id, name, period)")
        .eq("school_id", schoolId);
      if (error) throw error;
      return (data ?? []) as unknown as FeeAssignment[];
    },
  });
}

export interface FeeInvoiceFilters {
  periodKey?: string;
  classId?: string;
}

export function useFeeInvoices(schoolId: string, filters: FeeInvoiceFilters = {}) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).feeInvoices(filters.periodKey, filters.classId),
    enabled: !!schoolId,
    queryFn: async (): Promise<FeeInvoiceRead[]> => {
      const { data, error } = await supabase.rpc("fee_invoices_read", {
        p_school_id: schoolId,
        p_period_key: filters.periodKey ?? null,
        p_class_id: filters.classId ?? null,
        p_student_id: null,
      });
      if (error) throw error;
      return (data ?? []) as FeeInvoiceRead[];
    },
  });
}

export function useCurrentYear(schoolId: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).year,
    queryFn: async (): Promise<AcademicYear | null> => {
      const { data, error } = await supabase
        .from("academic_years")
        .select("*")
        .eq("school_id", schoolId)
        .eq("is_current", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useClasses(schoolId: string, options?: { activeOnly?: boolean }) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).classes,
    queryFn: async (): Promise<SchoolClass[]> => {
      let q = supabase
        .from("classes")
        .select("id, school_id, academic_year_id, name, archived_at, created_at, updated_at")
        .eq("school_id", schoolId)
        .order("name");
      if (options?.activeOnly) q = q.is("archived_at", null);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMyTeacherAssignments(schoolId: string) {
  const { session } = useAuth();
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).myClasses,
    enabled: !!session,
    queryFn: async (): Promise<TeacherAssignment[]> => {
      // F10: exactly the caller's active assignments — RLS scopes to the
      // School; the membership filter narrows to the caller (FR-ASSIGN-03).
      const { data: myMemberships, error: mErr } = await supabase
        .from("school_memberships")
        .select("id")
        .eq("school_id", schoolId)
        .eq("profile_id", session!.user.id);
      if (mErr) throw mErr;
      const ids = (myMemberships ?? []).map((m) => m.id);
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from("teacher_assignments")
        .select("id, school_id, class_id, membership_id, assigned_at, ended_at, created_at, updated_at, class:classes(id, name)")
        .eq("school_id", schoolId)
        .is("ended_at", null)
        .in("membership_id", ids)
        .order("assigned_at");
      if (error) throw error;
      return (data ?? []) as unknown as TeacherAssignment[];
    },
  });
}

export function useStudents(schoolId: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).students,
    queryFn: async (): Promise<Student[]> => {
      const { data, error } = await supabase
        .from("students")
        .select("*")
        .eq("school_id", schoolId)
        .order("full_name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useEnrollments(schoolId: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).enrollments,
    queryFn: async (): Promise<Enrollment[]> => {
      const { data, error } = await supabase
        .from("class_students")
        .select("id, school_id, class_id, student_id, academic_year_id, status, enrolled_at, ended_at, created_at, updated_at, student:students(id, full_name)")
        .eq("school_id", schoolId)
        .order("enrolled_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Enrollment[];
    },
  });
}

export function useRoster(schoolId: string, classId: string | null) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).roster(classId ?? ""),
    enabled: !!classId,
    queryFn: async (): Promise<Enrollment[]> => {
      const { data, error } = await supabase
        .from("class_students")
        .select("id, school_id, class_id, student_id, academic_year_id, status, enrolled_at, ended_at, created_at, updated_at, student:students(id, full_name)")
        .eq("class_id", classId!)
        .eq("status", "active")
        .order("enrolled_at");
      if (error) throw error;
      return (data ?? []) as unknown as Enrollment[];
    },
  });
}

export function useMembers(schoolId: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).members,
    queryFn: async (): Promise<MembershipWithProfile[]> => {
      const { data, error } = await supabase
        .from("school_memberships")
        .select("id, school_id, profile_id, role, created_at, profile:profiles(id, display_name, email)")
        .eq("school_id", schoolId)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as unknown as MembershipWithProfile[];
    },
  });
}

export function useInvitations(schoolId: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).invitations,
    queryFn: async (): Promise<SchoolInvitation[]> => {
      const { data, error } = await supabase
        .from("school_invitations")
        .select("id, school_id, email, role, status, expires_at, email_sent_at, created_at, created_by, accepted_at, accepted_by")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAssignments(schoolId: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).assignments,
    queryFn: async (): Promise<TeacherAssignment[]> => {
      const { data, error } = await supabase
        .from("teacher_assignments")
        .select("id, school_id, class_id, membership_id, assigned_at, ended_at, created_at, updated_at, class:classes(id, name)")
        .eq("school_id", schoolId)
        .order("assigned_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as TeacherAssignment[];
    },
  });
}

export function useDaySummary(schoolId: string, isoDate: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).summary(isoDate),
    queryFn: async (): Promise<ClassDaySummaryRow[]> => {
      const { data, error } = await supabase.rpc("class_day_summary", {
        p_school_id: schoolId,
        p_date: isoDate,
      });
      if (error) throw error;
      return (data ?? []) as ClassDaySummaryRow[];
    },
  });
}

export function useAttendanceSession(schoolId: string, sessionId: string | null) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).session(sessionId ?? ""),
    enabled: !!sessionId,
    queryFn: async (): Promise<{ session: AttendanceSession; records: AttendanceRecord[] } | null> => {
      const { data: sess, error: sErr } = await supabase
        .from("attendance_sessions")
        .select("*, class:classes(id, name)")
        .eq("id", sessionId!)
        .maybeSingle();
      if (sErr) throw sErr;
      if (!sess) return null;
      const { data: records, error: rErr } = await supabase
        .from("attendance_records")
        .select("*, student:students(id, full_name)")
        .eq("session_id", sessionId!)
        .order("created_at");
      if (rErr) throw rErr;
      return {
        session: sess as unknown as AttendanceSession,
        records: (records ?? []) as unknown as AttendanceRecord[],
      };
    },
  });
}

export function useHistory(schoolId: string, fromIso: string, toIso: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).history(fromIso, toIso),
    queryFn: async (): Promise<AttendanceSession[]> => {
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select("*, class:classes(id, name)")
        .eq("school_id", schoolId)
        .gte("session_date", fromIso)
        .lte("session_date", toIso)
        .order("session_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as AttendanceSession[];
    },
  });
}

/**
 * Client-side rollup of attendance over a date range (dashboard premium view).
 * The RPC surface is locked to the 7 canonical functions, so this aggregates
 * RLS-gated reads in JS — one query, volumes are tiny per School.
 */
export function useAttendanceTrend(schoolId: string, fromIso: string, toIso: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).trend(fromIso, toIso),
    queryFn: async (): Promise<AttendanceTrend> => {
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select(
          "id, session_date, submitted_at, last_corrected_at, class:classes(id, name), attendance_records(status)",
        )
        .eq("school_id", schoolId)
        .gte("session_date", fromIso)
        .lte("session_date", toIso)
        .order("session_date");
      if (error) throw error;

      // Bucket every calendar day in range so gaps stay visible on the x-axis.
      const points: AttendanceTrendPoint[] = [];
      const byDate = new Map<string, AttendanceTrendPoint>();
      for (let d = fromIso; d <= toIso; ) {
        const point: AttendanceTrendPoint = {
          date: d,
          present: 0,
          late: 0,
          absent: 0,
          total: 0,
          submittedSessions: 0,
        };
        points.push(point);
        byDate.set(d, point);
        const next = new Date(`${d}T00:00:00Z`);
        next.setUTCDate(next.getUTCDate() + 1);
        d = next.toISOString().slice(0, 10);
      }

      const activity: AttendanceActivityItem[] = [];
      for (const session of (data ?? []) as unknown as Array<{
        id: string;
        session_date: string;
        submitted_at: string;
        last_corrected_at: string | null;
        class: { id: string; name: string } | null;
        attendance_records: Array<{ status: string }>;
      }>) {
        const bucket = byDate.get(session.session_date);
        if (!bucket) continue; // query is date-range-filtered; defensive only
        for (const record of session.attendance_records ?? []) {
          if (record.status === "present") bucket.present += 1;
          else if (record.status === "late") bucket.late += 1;
          else if (record.status === "absent") bucket.absent += 1;
        }
        bucket.total = bucket.present + bucket.late + bucket.absent;
        bucket.submittedSessions += 1;
        const className = session.class?.name ?? "Class";
        activity.push({
          sessionId: session.id,
          className,
          sessionDate: session.session_date,
          kind: "submitted",
          at: session.submitted_at,
        });
        if (session.last_corrected_at) {
          activity.push({
            sessionId: session.id,
            className,
            sessionDate: session.session_date,
            kind: "corrected",
            at: session.last_corrected_at,
          });
        }
      }

      activity.sort((a, b) => (a.at < b.at ? 1 : -1));
      return { points, activity };
    },
  });
}

/** Resolve the session id for one class on one date (day-view drill-down). */
export function useSessionIdForClassDate(schoolId: string, classId: string | null, isoDate: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).submittedToday(`${classId ?? ""}@${isoDate}`),
    enabled: !!classId,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select("id")
        .eq("class_id", classId!)
        .eq("session_date", isoDate)
        .maybeSingle();
      if (error) throw error;
      return data?.id ?? null;
    },
  });
}

/** F12 on web (AD-25 platform parity): a Teacher with an active assignment
 *  submits one class's attendance for the school-local today, atomically
 *  through the one RPC (AR-04) — same semantics as the mobile screen. */
export function useSubmitAttendance(schoolId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SubmitAttendanceInput): Promise<SubmitAttendanceResult> => {
      const supabase = getSupabaseBrowserClient();
      const parsed = submitAttendanceSchema.safeParse(input);
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "Attendance data is invalid.");
      }
      const { data, error } = await supabase.rpc("submit_attendance", {
        p_class_id: parsed.data.class_id,
        p_session_date: parsed.data.session_date,
        p_records: parsed.data.records,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) throw new Error("Attendance submission returned no result.");
      return row as SubmitAttendanceResult;
    },
    onSuccess: async (_result, variables) => {
      // Prefix-match summary(date) + trend(...) + session(...) in one call.
      await queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
      // The panel's already-submitted probe (useSessionIdForClassDate) uses
      // exactly this composite key — flip it so the UI goes read-only.
      await queryClient.invalidateQueries({
        queryKey: qk.school(schoolId).submittedToday(
          `${variables.class_id}@${variables.session_date}`,
        ),
      });
    },
    onError: async (error, variables) => {
      // A duplicate submission still means today's session exists — surface
      // the read-only view instead of a dead-end error state (AR-05).
      if (isClassPulseCode(error, "already_submitted")) {
        await queryClient.invalidateQueries({
          queryKey: qk.school(schoolId).submittedToday(
            `${variables.class_id}@${variables.session_date}`,
          ),
        });
      }
    },
  });
}

/** AD-19: teacher attendance for one school-local date (null = not submitted). */
export function useTeacherAttendance(schoolId: string, isoDate: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).teacherAttendance(isoDate),
    queryFn: async (): Promise<{
      session: TeacherAttendanceSession;
      records: TeacherAttendanceRecord[];
    } | null> => {
      const { data: session, error } = await supabase
        .from("teacher_attendance_sessions")
        .select("*")
        .eq("school_id", schoolId)
        .eq("session_date", isoDate)
        .maybeSingle();
      if (error) throw error;
      if (!session) return null;
      const { data: records, error: recError } = await supabase
        .from("teacher_attendance_records")
        .select("*, membership:school_memberships(id, role, profile:profiles(display_name, email))")
        .eq("session_id", session.id);
      if (recError) throw recError;
      return {
        session: session as unknown as TeacherAttendanceSession,
        records: (records ?? []) as unknown as TeacherAttendanceRecord[],
      };
    },
  });
}

/** Submit today's teacher attendance (vice_principal or principal — AD-18). */
export function useSubmitTeacherAttendance(schoolId: string, isoDate: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      records: Array<{ membership_id: string; status: AttendanceStatus }>,
    ): Promise<SubmitTeacherAttendanceResult> => {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.rpc("submit_teacher_attendance", {
        p_school_id: schoolId,
        p_records: records,
      });
      if (error) throw error;
      return data as unknown as SubmitTeacherAttendanceResult;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).teacherAttendance(isoDate) });
      queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
    },
  });
}

/** Reports (F18): raw sessions+records over a range; aggregation happens in
 * @classpulse/shared (reports.ts — AD-25) so multiple reports share one
 * cached read. */

export function useAttendanceRange(schoolId: string, fromIso: string, toIso: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).attendanceRange(fromIso, toIso),
    queryFn: async (): Promise<AttendanceRangeSession[]> => {
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select(
          "id, class_id, session_date, submitted_at, class:classes(id, name), attendance_records(student_id, status)",
        )
        .eq("school_id", schoolId)
        .gte("session_date", fromIso)
        .lte("session_date", toIso)
        .order("session_date");
      if (error) throw error;
      return (data ?? []) as unknown as AttendanceRangeSession[];
    },
  });
}

export function useTeacherAttendanceRange(schoolId: string, fromIso: string, toIso: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).teacherAttendanceRange(fromIso, toIso),
    queryFn: async (): Promise<TeacherAttendanceRangeSession[]> => {
      const { data, error } = await supabase
        .from("teacher_attendance_sessions")
        .select("id, session_date, submitted_at, teacher_attendance_records(membership_id, status)")
        .eq("school_id", schoolId)
        .gte("session_date", fromIso)
        .lte("session_date", toIso)
        .order("session_date");
      if (error) throw error;
      return (data ?? []) as unknown as TeacherAttendanceRangeSession[];
    },
  });
}

/** FR-SCHOOL-06: switching schools clears all School-scoped caches. */
export function useClearSchoolCache() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.removeQueries({ queryKey: qk.schoolTree });
  };
}

// ---- Billing (AD-24 / F20) ---------------------------------------------------

export function useBillingStatus(schoolId: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).billing,
    queryFn: async (): Promise<SchoolBillingStatus | null> => {
      const { data, error } = await supabase.rpc("school_billing_status", {
        p_school_id: schoolId,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return (row ?? null) as SchoolBillingStatus | null;
    },
  });
}

export function useInvoices(schoolId: string) {
  const supabase = getSupabaseBrowserClient();
  return useQuery({
    queryKey: qk.school(schoolId).invoices,
    queryFn: async (): Promise<SchoolInvoice[]> => {
      const { data, error } = await supabase
        .from("school_invoices")
        .select(
          "id, school_id, seats, billing_cycle, period_start, period_end, amount, status, due_date, paid_at, paid_amount, payment_method, note, created_at",
        )
        .eq("school_id", schoolId)
        .order("period_start", { ascending: false });
      if (error) throw error;
      return (data ?? []) as SchoolInvoice[];
    },
  });
}
