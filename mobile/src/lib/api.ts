import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addDays,
  qk,
  type AcademicYear,
  type AttendanceRangeSession,
  type AttendanceRecord,
  type AttendanceSession,
  type AttendanceStatus,
  type ClassDaySummaryRow,
  type Enrollment,
  type MembershipWithProfile,
  type MembershipWithSchool,
  type SchoolBillingStatus,
  type SchoolClass,
  type SchoolInvoice,
  type SchoolInvitation,
  type Student,
  type StudentAttendanceRecord,
  type SubmitTeacherAttendanceResult,
  type TeacherAttendanceRangeSession,
  type TeacherAttendanceRecord,
  type TeacherAttendanceSession,
  type TeacherAssignment,
  type FeeAssignment,
  type FeeHead,
  type FeeInvoiceRead,
} from "@classpulse/shared";

import { useAuth } from "@/lib/auth-context";
import { getSupabaseClient } from "@/lib/supabase";

export function useMySchools() {
  const { session } = useAuth();
  const supabase = getSupabaseClient();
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
        .select(
          "id, school_id, profile_id, role, created_at, school:schools(id, name, timezone)",
        )
        .eq("profile_id", session!.user.id)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as unknown as MembershipWithSchool[];
    },
  });
}

export function useClasses(schoolId: string, activeOnly = true) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).classes,
    enabled: !!schoolId,
    queryFn: async (): Promise<SchoolClass[]> => {
      let query = supabase
        .from("classes")
        .select(
          "id, school_id, academic_year_id, name, archived_at, created_at, updated_at",
        )
        .eq("school_id", schoolId)
        .order("name");
      if (activeOnly) query = query.is("archived_at", null);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMyTeacherAssignments(schoolId: string) {
  const { session } = useAuth();
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).myClasses,
    enabled: !!schoolId && !!session,
    queryFn: async (): Promise<TeacherAssignment[]> => {
      const { data: memberships, error: membershipError } = await supabase
        .from("school_memberships")
        .select("id")
        .eq("school_id", schoolId)
        .eq("profile_id", session!.user.id)
        .eq("role", "teacher");
      if (membershipError) throw membershipError;
      const membershipIds = (memberships ?? []).map((membership) => membership.id);
      if (membershipIds.length === 0) return [];

      const { data, error } = await supabase
        .from("teacher_assignments")
        .select(
          "id, school_id, class_id, membership_id, assigned_at, ended_at, created_at, updated_at, class:classes(id, name)",
        )
        .eq("school_id", schoolId)
        .is("ended_at", null)
        .in("membership_id", membershipIds)
        .order("assigned_at");
      if (error) throw error;
      return (data ?? []) as unknown as TeacherAssignment[];
    },
  });
}

export function useRoster(schoolId: string, classId: string | null) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).roster(classId ?? ""),
    enabled: !!schoolId && !!classId,
    queryFn: async (): Promise<Enrollment[]> => {
      const { data, error } = await supabase
        .from("class_students")
        .select(
          "id, school_id, class_id, student_id, academic_year_id, status, enrolled_at, ended_at, created_at, updated_at, student:students(id, full_name)",
        )
        .eq("class_id", classId!)
        .eq("status", "active")
        .order("enrolled_at");
      if (error) throw error;
      return (data ?? []) as unknown as Enrollment[];
    },
  });
}

export function useDaySummary(schoolId: string, date: string) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).summary(date),
    enabled: !!schoolId,
    queryFn: async (): Promise<ClassDaySummaryRow[]> => {
      const { data, error } = await supabase.rpc("class_day_summary", {
        p_school_id: schoolId,
        p_date: date,
      });
      if (error) throw error;
      return (data ?? []) as ClassDaySummaryRow[];
    },
  });
}

/** F14: per-class date-range history — `days` sets the lookback window. */
export function useAttendanceHistory(schoolId: string, today: string, days = 30) {
  const supabase = getSupabaseClient();
  const from = addDays(today, -days);
  return useQuery({
    queryKey: qk.school(schoolId).history(from, today),
    enabled: !!schoolId,
    queryFn: async (): Promise<AttendanceSession[]> => {
      const { data, error } = await supabase
        .from("attendance_sessions")
        .select(
          "id, school_id, class_id, session_date, submitted_at, submitted_by, last_corrected_at, last_corrected_by, created_at, updated_at, class:classes(id, name)",
        )
        .eq("school_id", schoolId)
        .gte("session_date", from)
        .lte("session_date", today)
        .order("session_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as AttendanceSession[];
    },
  });
}

export function useAttendanceRecords(
  schoolId: string,
  sessionId: string | null,
) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).session(sessionId ?? ""),
    enabled: !!schoolId && !!sessionId,
    queryFn: async (): Promise<AttendanceRecord[]> => {
      const { data, error } = await supabase
        .from("attendance_records")
        .select(
          "id, school_id, session_id, student_id, status, corrected_by, corrected_at, correction_note, created_at, updated_at, student:students(id, full_name)",
        )
        .eq("school_id", schoolId)
        .eq("session_id", sessionId!);
      if (error) throw error;
      return (data ?? []) as unknown as AttendanceRecord[];
    },
  });
}

export function useStudentAttendanceHistory(
  schoolId: string,
  studentId: string | null,
  today: string,
) {
  const supabase = getSupabaseClient();
  const from = addDays(today, -30);
  return useQuery({
    queryKey: qk.school(schoolId).studentHistory(studentId ?? "", from, today),
    enabled: !!schoolId && !!studentId,
    queryFn: async (): Promise<StudentAttendanceRecord[]> => {
      const { data, error } = await supabase
        .from("attendance_records")
        .select(
          "id, school_id, session_id, student_id, status, corrected_by, corrected_at, correction_note, created_at, updated_at, session:attendance_sessions!inner(session_date, class:classes(name))",
        )
        .eq("school_id", schoolId)
        .eq("student_id", studentId!)
        .gte("session.session_date", from)
        .lte("session.session_date", today);
      if (error) throw error;
      return ((data ?? []) as unknown as StudentAttendanceRecord[]).sort(
        (a, b) =>
          (b.session?.session_date ?? "").localeCompare(
            a.session?.session_date ?? "",
          ),
      );
    },
  });
}

/** All Memberships in the School with their Profiles (management surfaces). */
export function useMembers(schoolId: string) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).members,
    enabled: !!schoolId,
    queryFn: async (): Promise<MembershipWithProfile[]> => {
      const { data, error } = await supabase
        .from("school_memberships")
        .select(
          "id, school_id, profile_id, role, created_at, profile:profiles(id, display_name, email)",
        )
        .eq("school_id", schoolId)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as unknown as MembershipWithProfile[];
    },
  });
}

/** AD-19: teacher attendance for one school-local date (null = not submitted). */
export function useTeacherAttendance(schoolId: string, isoDate: string) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).teacherAttendance(isoDate),
    enabled: !!schoolId,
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
        .select(
          "*, membership:school_memberships(id, role, profile:profiles(display_name, email))",
        )
        .eq("session_id", session.id);
      if (recError) throw recError;
      return {
        session: session as unknown as TeacherAttendanceSession,
        records: (records ?? []) as unknown as TeacherAttendanceRecord[],
      };
    },
  });
}

/** AD-19: submit teacher attendance (vice_principal or principal — AD-18). */
export function useSubmitTeacherAttendance(schoolId: string, isoDate: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      records: Array<{ membership_id: string; status: AttendanceStatus }>,
    ): Promise<SubmitTeacherAttendanceResult> => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.rpc("submit_teacher_attendance", {
        p_school_id: schoolId,
        p_records: records,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) throw new Error("Teacher attendance submission returned no result.");
      return row as SubmitTeacherAttendanceResult;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: qk.school(schoolId).teacherAttendance(isoDate),
      });
      await queryClient.invalidateQueries({ queryKey: qk.school(schoolId).attendance });
    },
  });
}

// ---- Management surfaces (AD-25 parity — same shapes as the web api) ------

// ---------------------------------------------------------------------------
// School-side fees (F21 / AD-28, #98 — web parity). Reads ride RLS
// (heads/assignments) and the canonical read-RPC (invoices).

export function useFeeHeads(schoolId: string) {
  const supabase = getSupabaseClient();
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
  const supabase = getSupabaseClient();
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
  const supabase = getSupabaseClient();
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
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).year,
    enabled: !!schoolId,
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

export function useStudents(schoolId: string) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).students,
    enabled: !!schoolId,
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
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).enrollments,
    enabled: !!schoolId,
    queryFn: async (): Promise<Enrollment[]> => {
      const { data, error } = await supabase
        .from("class_students")
        .select(
          "school_id, class_id, student_id, academic_year_id, status, enrolled_at, ended_at, created_at, updated_at, student:students(id, full_name)",
        )
        .eq("school_id", schoolId)
        .order("enrolled_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Enrollment[];
    },
  });
}

export function useInvitations(schoolId: string) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).invitations,
    enabled: !!schoolId,
    queryFn: async (): Promise<SchoolInvitation[]> => {
      const { data, error } = await supabase
        .from("school_invitations")
        .select(
          "id, school_id, email, role, status, expires_at, email_sent_at, created_at, created_by, accepted_at, accepted_by",
        )
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAssignments(schoolId: string) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).assignments,
    enabled: !!schoolId,
    queryFn: async (): Promise<TeacherAssignment[]> => {
      const { data, error } = await supabase
        .from("teacher_assignments")
        .select(
          "id, school_id, class_id, membership_id, assigned_at, ended_at, created_at, updated_at, class:classes(id, name)",
        )
        .eq("school_id", schoolId)
        .order("assigned_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as TeacherAssignment[];
    },
  });
}

/** F18 range read: raw sessions+records for the report aggregations (shared
 * reports.ts in @classpulse — same cached shape as web). */
export function useAttendanceRange(schoolId: string, fromIso: string, toIso: string) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).attendanceRange(fromIso, toIso),
    enabled: !!schoolId,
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

/** F18 range read: teacher attendance sessions (AD-19 data). */
export function useTeacherAttendanceRange(schoolId: string, fromIso: string, toIso: string) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).teacherAttendanceRange(fromIso, toIso),
    enabled: !!schoolId,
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

/** AD-24: billing status for the School (all roles; lazy rollover inside). */
export function useBillingStatus(schoolId: string) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).billing,
    enabled: !!schoolId,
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

/** AD-24: invoice history (paid operator-side only). */
export function useInvoices(schoolId: string) {
  const supabase = getSupabaseClient();
  return useQuery({
    queryKey: qk.school(schoolId).invoices,
    enabled: !!schoolId,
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
