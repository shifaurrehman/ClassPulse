import type { AttendanceStatus } from "./constants";

/**
 * Pure attendance-draft logic for the submission screens (F12): statuses
 * default to present (AR-03) and cycle present → absent → late on tap.
 * Shared by web + mobile (AD-25 parity) so the rules are unit-tested once.
 */

export type AttendanceDraft = Record<string, AttendanceStatus>;

export const NEXT_STATUS: Record<AttendanceStatus, AttendanceStatus> = {
  present: "absent",
  absent: "late",
  late: "present",
};

/** AR-03: unmarked students are present — exceptions only. */
export function statusFor(draft: AttendanceDraft, studentId: string): AttendanceStatus {
  return draft[studentId] ?? "present";
}

/** Cycle one student's status, returning a new draft (immutable). */
export function cycleStatus(draft: AttendanceDraft, studentId: string): AttendanceDraft {
  return { ...draft, [studentId]: NEXT_STATUS[statusFor(draft, studentId)] };
}

/** Seed a default draft (all present) from the roster's student ids. */
export function defaultDraft(studentIds: string[]): AttendanceDraft {
  return Object.fromEntries(studentIds.map((id) => [id, "present" as const]));
}