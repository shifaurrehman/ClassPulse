"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { qk, type ClassDaySummaryRow } from "@classpulse/shared";
import type {
  AcademicYear,
  AttendanceRecord,
  AttendanceSession,
  Enrollment,
  MembershipWithProfile,
  MembershipWithSchool,
  SchoolClass,
  SchoolInvitation,
  Student,
  TeacherAssignment,
} from "@classpulse/shared";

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
      const { data, error } = await supabase
        .from("school_memberships")
        .select("id, school_id, profile_id, role, created_at, school:schools(id, name, timezone)")
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as unknown as MembershipWithSchool[];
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
        .select("id, school_id, email, status, expires_at, email_sent_at, created_at, created_by, accepted_at, accepted_by")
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

/** FR-SCHOOL-06: switching schools clears all School-scoped caches. */
export function useClearSchoolCache() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.removeQueries({ queryKey: qk.schoolTree });
  };
}
