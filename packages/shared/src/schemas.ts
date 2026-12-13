// Zod schemas — the single validation source for both apps (NFR-MAINT-01).

import { z } from "zod";

import { ATTENDANCE_STATUSES, INVITATION_ROLES, ROLES, TIMEZONES } from "./constants";

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters");

/** Settings (F19): display name edit — mirrors the profiles constraint. */
export const displayNameSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(80, "Display name must be at most 80 characters"),
});
export type DisplayNameInput = z.infer<typeof displayNameSchema>;

/** Settings (F19): new password + confirmation. */
export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((values) => values.password === values.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });
export type NewPasswordInput = z.infer<typeof newPasswordSchema>;

export const signUpSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(80, "Display name must be at most 80 characters"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: passwordSchema,
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const updatePasswordSchema = z.object({ password: passwordSchema });
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;

export const createSchoolSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "School name is required")
    .max(100, "School name must be at most 100 characters"),
  timezone: z.string().refine((tz) => TIMEZONES.includes(tz), {
    message: "Select a timezone",
  }),
});
export type CreateSchoolInput = z.infer<typeof createSchoolSchema>;

export const updateSchoolSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "School name is required")
    .max(100, "School name must be at most 100 characters")
    .optional(),
  timezone: z
    .string()
    .refine((tz) => TIMEZONES.includes(tz), { message: "Select a timezone" })
    .optional(),
});
export type UpdateSchoolInput = z.infer<typeof updateSchoolSchema>;

export const inviteTeacherSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(INVITATION_ROLES),
});
export type InviteTeacherInput = z.infer<typeof inviteTeacherSchema>;

export const classFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Class name is required")
    .max(80, "Class name must be at most 80 characters"),
});
export type ClassFormInput = z.infer<typeof classFormSchema>;

export const studentFormSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Student name is required")
    .max(120, "Student name must be at most 120 characters"),
});
export type StudentFormInput = z.infer<typeof studentFormSchema>;

export const enrollmentFormSchema = z.object({
  student_id: z.string().uuid("Select a student"),
  class_id: z.string().uuid("Select a class"),
});
export type EnrollmentFormInput = z.infer<typeof enrollmentFormSchema>;

const attendanceRecordInput = z.object({
  student_id: z.string().uuid(),
  status: z.enum(ATTENDANCE_STATUSES),
});
export type AttendanceRecordInput = z.infer<typeof attendanceRecordInput>;

export const submitAttendanceSchema = z.object({
  class_id: z.string().uuid(),
  session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  records: z.array(attendanceRecordInput).min(1, "The roster is empty"),
});
export type SubmitAttendanceInput = z.infer<typeof submitAttendanceSchema>;

const correctionRecordInput = z.object({
  record_id: z.string().uuid(),
  status: z.enum(ATTENDANCE_STATUSES),
});

export const correctAttendanceSchema = z.object({
  session_id: z.string().uuid(),
  records: z.array(correctionRecordInput).min(1, "Select at least one change"),
  note: z
    .string()
    .trim()
    .max(500, "Note must be at most 500 characters")
    .optional(),
});
export type CorrectAttendanceInput = z.infer<typeof correctAttendanceSchema>;

export const assignmentFormSchema = z.object({
  class_id: z.string().uuid("Select a class"),
  teacher_membership_id: z.string().uuid("Select a teacher"),
});
export type AssignmentFormInput = z.infer<typeof assignmentFormSchema>;

// Runtime guards for values arriving from the network.
export const roleSchema = z.enum(ROLES);
