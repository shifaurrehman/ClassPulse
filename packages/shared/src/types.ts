// Row shapes mirroring the 11 canonical tables + RPC results.
// Supabase returns snake_case columns; these types use them verbatim.

import type {
  AttendanceStatus,
  EnrollmentStatus,
  InvitationStatus,
  Role,
} from "./constants";

export interface Profile {
  id: string;
  display_name: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface School {
  id: string;
  name: string;
  timezone: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

/** A row of `school_memberships` joined with the School and Profile. */
export interface MembershipWithSchool {
  id: string;
  school_id: string;
  profile_id: string;
  role: Role;
  created_at: string;
  school: Pick<School, "id" | "name" | "timezone">;
}

export interface MembershipWithProfile {
  id: string;
  school_id: string;
  profile_id: string;
  role: Role;
  created_at: string;
  profile: Pick<Profile, "id" | "display_name" | "email"> | null;
}

export interface SchoolInvitation {
  id: string;
  school_id: string;
  email: string;
  role: Role;
  status: InvitationStatus;
  expires_at: string;
  email_sent_at: string | null;
  created_at: string;
  created_by: string;
  accepted_at: string | null;
  accepted_by: string | null;
}

export interface AcademicYear {
  id: string;
  school_id: string;
  label: string;
  starts_on: string;
  ends_on: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

/** `classes` row — named SchoolClass to avoid the reserved word. */
export interface SchoolClass {
  id: string;
  school_id: string;
  academic_year_id: string;
  name: string;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Student {
  id: string;
  school_id: string;
  full_name: string;
  inactive_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Enrollment {
  id: string;
  school_id: string;
  class_id: string;
  student_id: string;
  academic_year_id: string;
  status: EnrollmentStatus;
  enrolled_at: string;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
  student?: Pick<Student, "id" | "full_name"> | null;
}

export interface TeacherAssignment {
  id: string;
  school_id: string;
  class_id: string;
  membership_id: string;
  assigned_at: string;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
  class?: Pick<SchoolClass, "id" | "name"> | null;
}

export interface AttendanceSession {
  id: string;
  school_id: string;
  class_id: string;
  session_date: string;
  submitted_at: string;
  submitted_by: string;
  last_corrected_at: string | null;
  last_corrected_by: string | null;
  created_at: string;
  updated_at: string;
  class?: Pick<SchoolClass, "id" | "name"> | null;
}

export interface AttendanceRecord {
  id: string;
  school_id: string;
  session_id: string;
  student_id: string;
  status: AttendanceStatus;
  corrected_by: string | null;
  corrected_at: string | null;
  correction_note: string | null;
  created_at: string;
  updated_at: string;
  student?: Pick<Student, "id" | "full_name"> | null;
}

export interface StudentAttendanceRecord extends AttendanceRecord {
  session:
    | (Pick<AttendanceSession, "session_date"> & {
        class: Pick<SchoolClass, "name"> | null;
      })
    | null;
}

/** One row of the `class_day_summary` RPC. */
export interface ClassDaySummaryRow {
  class_id: string;
  class_name: string;
  is_submitted: boolean;
  total_students: number | null;
  present_count: number | null;
  absent_count: number | null;
  late_count: number | null;
  submitted_at: string | null;
}

// ---- RPC results ------------------------------------------------------------

export interface CreateSchoolInvitationResult {
  invitation_id: string;
  token: string;
  expires_at: string;
}

export interface AcceptSchoolInvitationResult {
  school_id: string;
  school_name: string;
  role: Role;
}

export interface SubmitAttendanceResult {
  session_id: string;
  present: number;
  absent: number;
  late: number;
}

/** AD-19: teacher attendance — one session per School per school-local date. */
export interface TeacherAttendanceSession {
  id: string;
  school_id: string;
  session_date: string;
  submitted_at: string;
  submitted_by: string;
}

export interface TeacherAttendanceRecord {
  id: string;
  session_id: string;
  school_id: string;
  membership_id: string;
  status: AttendanceStatus;
  created_at: string;
  updated_at: string;
  /** Nested join used by the web read hook. */
  membership?: {
    id: string;
    role: Role;
    profile?: { display_name: string; email: string } | null;
  } | null;
}

export interface SubmitTeacherAttendanceResult {
  session_id: string;
  present: number;
  absent: number;
  late: number;
}

/** One school-day of aggregated attendance counts (client-side rollup). */
export interface AttendanceTrendPoint {
  date: string; // ISO YYYY-MM-DD (school-local)
  present: number;
  late: number;
  absent: number;
  total: number; // present + late + absent
  submittedSessions: number;
}

/** Feed item derived from sessions (submissions + corrections). */
export interface AttendanceActivityItem {
  sessionId: string;
  className: string;
  sessionDate: string;
  kind: "submitted" | "corrected";
  at: string; // submitted_at or last_corrected_at
}

export interface AttendanceTrend {
  points: AttendanceTrendPoint[]; // ascending by date, one per calendar day in range
  activity: AttendanceActivityItem[]; // descending by `at`
}
