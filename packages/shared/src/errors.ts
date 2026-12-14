// classpulse.<code> → human messages (RPC_FUNCTIONS.md error table;
// NFR-USA-02: rejected operations surface human-readable errors).

export const CLASSPULSE_ERROR_PREFIX = "classpulse.";

export interface ClassPulseError {
  code: string;
  message: string;
  raw: unknown;
}

const MESSAGES: Record<string, string> = {
  invalid_input: "That input looks invalid. Please check and try again.",
  not_found: "We couldn't find what you were looking for.",
  forbidden: "You don't have permission to do that.",
  class_archived: "This class is archived and can't be used anymore.",
  already_member: "This email already belongs to the School.",
  invitation_invalid:
    "This invitation link is invalid or has already been used.",
  invitation_expired: "This invitation has expired. Ask the Principal to send a new one.",
  email_mismatch:
    "This invitation was sent to a different email address. Sign in with the invited account.",
  not_teacher: "Only Teachers can be assigned to classes.",
  duplicate_assignment: "This teacher is already assigned to this class.",
  not_assigned: "You are not assigned to this class.",
  date_not_today:
    "Attendance can only be submitted for the School's current local date.",
  roster_mismatch:
    "The student list changed while you were working. Please reopen the class and try again.",
  already_submitted:
    "Attendance for this class and date has already been submitted.",
  school_blocked:
    "Attendance submission is blocked for this School — payment is pending. The Principal can see the billing status under Settings.",
  invalid_plan:
    "That plan isn't available. Check the student count and billing cycle.",
  invalid_transition: "This change isn't allowed.",
};

const FALLBACK =
  "Something went wrong. Please try again — if it keeps happening, contact support.";

/** Extract a `classpulse.<code>` error from a supabase-js / PostgREST error. */
export function parseClassPulseError(err: unknown): ClassPulseError {
  const rawMessage =
    typeof err === "object" && err !== null && "message" in err
      ? String((err as { message?: unknown }).message ?? "")
      : typeof err === "string"
        ? err
        : "";

  const match = rawMessage.match(/classpulse\.([a-z_]+)(?::\s*(.*))?/);
  if (match) {
    const code = match[1];
    return {
      code,
      message: MESSAGES[code] ?? match[2] ?? FALLBACK,
      raw: err,
    };
  }

  // Network / connectivity (NFR-COMP-01 explicit offline errors)
  if (
    typeof err === "object" &&
    err !== null &&
    (("code" in err && String((err as { code?: unknown }).code).toUpperCase() === "NETWORK_ERROR") ||
      rawMessage.toLowerCase().includes("failed to fetch") ||
      rawMessage.toLowerCase().includes("network"))
  ) {
    return {
      code: "offline",
      message:
        "You appear to be offline. Attendance submission needs a connection — nothing was queued or saved.",
      raw: err,
    };
  }

  return { code: "unknown", message: rawMessage || FALLBACK, raw: err };
}

/** True when the error is one of the given classpulse codes. */
export function isClassPulseCode(err: unknown, ...codes: string[]): boolean {
  const parsed = parseClassPulseError(err);
  return codes.includes(parsed.code);
}
