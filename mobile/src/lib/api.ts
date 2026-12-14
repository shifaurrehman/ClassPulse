import { useQuery } from "@tanstack/react-query";

import {
  addDays,
  qk,
  type AttendanceRecord,
  type AttendanceSession,
  type ClassDaySummaryRow,
  type Enrollment,
  type MembershipWithSchool,
  type SchoolClass,
  type StudentAttendanceRecord,
  type TeacherAssignment,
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
      const { data, error } = await supabase
        .from("school_memberships")
        .select(
          "id, school_id, profile_id, role, created_at, school:schools(id, name, timezone)",
        )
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
    enabled: !!session,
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
    enabled: !!classId,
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
    enabled: !!sessionId,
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
    enabled: !!studentId,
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
