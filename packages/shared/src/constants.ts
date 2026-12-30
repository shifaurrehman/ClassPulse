// Canonical constants — docs/00-foundation/GLOSSARY.md.

export const ROLES = ["principal", "vice_principal", "teacher"] as const;
export type Role = (typeof ROLES)[number];

/** Roles a Principal can invite (AD-18). */
export const INVITATION_ROLES = ["teacher", "vice_principal"] as const;
export type InvitationRole = (typeof INVITATION_ROLES)[number];

/** Display label for a role (web + mobile). */
export function roleLabel(role: Role | InvitationRole): string {
  switch (role) {
    case "principal":
      return "Principal";
    case "vice_principal":
      return "Vice Principal";
    case "teacher":
      return "Teacher";
  }
}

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

export const INVITATION_EXPIRY_DAYS = 7;

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { label: string; color: string }
> = {
  present: { label: "Present", color: "text-emerald-600" },
  absent: { label: "Absent", color: "text-red-600" },
  late: { label: "Late", color: "text-amber-600" },
};

// Curated IANA timezone picker (AD-01: creators choose; UI defaults to device
// timezone — OQ-02). UTC always first as an escape hatch.
export const TIMEZONES: string[] = [
  "UTC",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Asia/Tehran",
  "Asia/Kathmandu",
  "Asia/Colombo",
  "Asia/Singapore",
  "Asia/Hong_Kong",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Jakarta",
  "Asia/Manila",
  "Asia/Bangkok",
  "Asia/Kuala_Lumpur",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Australia/Perth",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Lisbon",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Rome",
  "Europe/Amsterdam",
  "Europe/Brussels",
  "Europe/Zurich",
  "Europe/Stockholm",
  "Europe/Oslo",
  "Europe/Copenhagen",
  "Europe/Warsaw",
  "Europe/Istanbul",
  "Europe/Moscow",
  "Africa/Cairo",
  "Africa/Lagos",
  "Africa/Nairobi",
  "Africa/Johannesburg",
  "America/New_York",
  "America/Toronto",
  "America/Chicago",
  "America/Mexico_City",
  "America/Denver",
  "America/Los_Angeles",
  "America/Vancouver",
  "America/Sao_Paulo",
  "America/Argentina/Buenos_Aires",
  "America/Bogota",
  "America/Lima",
  "America/Santiago",
  "Pacific/Auckland",
];

/** Support contact (#49) — one source for the legal pages, Settings, and
 *  the landing footer; changing it here changes it everywhere. */
export const SUPPORT_EMAIL = "shifaurrehman2006@gmail.com";

/** Published support response target (#49). Shown ONLY alongside a
 *  configured WhatsApp channel — never as a standalone promise (the #72
 *  rule: no claim the deployed system doesn't back). */
export const SUPPORT_RESPONSE_TARGET = "the same day before 8pm (PKT)";
