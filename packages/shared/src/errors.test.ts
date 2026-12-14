import { describe, expect, it } from "vitest";

import { isClassPulseCode, parseClassPulseError } from "./errors";

describe("parseClassPulseError", () => {
  it("maps every registered classpulse code to its human message", () => {
    const cases: Array<[string, string]> = [
      ["classpulse.not_found", "We couldn't find what you were looking for."],
      ["classpulse.forbidden", "You don't have permission to do that."],
      ["classpulse.already_member", "This email already belongs to the School."],
      ["classpulse.invitation_expired", "This invitation has expired. Ask the Principal to send a new one."],
      ["classpulse.not_assigned", "You are not assigned to this class."],
      [
        "classpulse.date_not_today",
        "Attendance can only be submitted for the School's current local date.",
      ],
      [
        "classpulse.already_submitted",
        "Attendance for this class and date has already been submitted.",
      ],
    ];
    for (const [raw, expected] of cases) {
      expect(parseClassPulseError({ message: raw })).toMatchObject({ code: raw.slice("classpulse.".length), message: expected });
    }
  });

  it("extracts codes embedded in longer PostgREST messages", () => {
    const err = { message: 'RPC failed: classpulse.roster_mismatch (details in log)' };
    const parsed = parseClassPulseError(err);
    expect(parsed.code).toBe("roster_mismatch");
    expect(parsed.message).toBe("The student list changed while you were working. Please reopen the class and try again.");
    expect(parsed.raw).toBe(err);
  });

  it("falls back to the detail text for unregistered codes", () => {
    expect(parseClassPulseError({ message: "classpulse.future_code: something new" })).toMatchObject({
      code: "future_code",
      message: "something new",
    });
  });

  it("falls back to the generic message for unregistered codes without detail", () => {
    expect(parseClassPulseError("classpulse.future_code").message).toContain("Something went wrong");
  });

  it("detects network errors by code, fetch failure, and message", () => {
    expect(parseClassPulseError({ code: "NETWORK_ERROR", message: "" }).code).toBe("offline");
    expect(parseClassPulseError({ message: "Failed to fetch" }).code).toBe("offline");
    expect(parseClassPulseError({ message: "Network request failed" }).code).toBe("offline");
  });

  it("passes non-classpulse messages through as unknown", () => {
    const parsed = parseClassPulseError({ message: "JWT expired" });
    expect(parsed).toMatchObject({ code: "unknown", message: "JWT expired" });
  });

  it("uses the generic fallback for empty or non-error input", () => {
    expect(parseClassPulseError(null).message).toContain("Something went wrong");
    expect(parseClassPulseError(undefined).code).toBe("unknown");
    expect(parseClassPulseError(42).code).toBe("unknown");
  });
});

describe("isClassPulseCode", () => {
  it("matches any of the listed codes", () => {
    expect(isClassPulseCode({ message: "classpulse.forbidden" }, "not_found", "forbidden")).toBe(true);
    expect(isClassPulseCode({ message: "classpulse.forbidden" }, "not_found")).toBe(false);
    expect(isClassPulseErrorOffline()).toBe(true);
  });
});

function isClassPulseErrorOffline(): boolean {
  // offline is a client-side code, not an RPC one — still detectable
  return isClassPulseCode({ message: "Failed to fetch" }, "offline");
}
