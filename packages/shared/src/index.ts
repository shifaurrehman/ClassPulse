// @classpulse/shared — types, Zod schemas, constants shared by web + mobile.
// Canonical names per docs/00-foundation/GLOSSARY.md.

export const ROLES = ["principal", "teacher"] as const;
export type Role = (typeof ROLES)[number];

export const ATTENDANCE_STATUSES = ["present", "absent", "late"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ENROLLMENT_STATUSES = ["active", "inactive"] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const INVITATION_STATUSES = [
  "pending",
  "accepted",
  "expired",
  "revoked",
] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];
