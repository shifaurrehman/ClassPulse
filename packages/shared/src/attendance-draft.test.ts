import { describe, expect, it } from "vitest";

import {
  cycleStatus,
  defaultDraft,
  type AttendanceDraft,
  NEXT_STATUS,
  statusFor,
} from "./attendance-draft";

describe("attendance-draft (F12 / AR-03)", () => {
  it("defaults unmarked students to present", () => {
    expect(statusFor({}, "s1")).toBe("present");
    expect(statusFor({ s1: "absent" }, "s1")).toBe("absent");
  });

  it("cycles present → absent → late → present", () => {
    expect(NEXT_STATUS.present).toBe("absent");
    expect(NEXT_STATUS.absent).toBe("late");
    expect(NEXT_STATUS.late).toBe("present");

    let draft: AttendanceDraft = {};
    draft = cycleStatus(draft, "s1"); // present → absent
    expect(draft.s1).toBe("absent");
    draft = cycleStatus(draft, "s1"); // absent → late
    expect(draft.s1).toBe("late");
    draft = cycleStatus(draft, "s1"); // late → present
    expect(draft.s1).toBe("present");
  });

  it("cycles one student without touching others (immutable)", () => {
    const draft: AttendanceDraft = { s1: "late", s2: "absent" };
    const next = cycleStatus(draft, "s1");
    expect(next).toEqual({ s1: "present", s2: "absent" });
    expect(draft).toEqual({ s1: "late", s2: "absent" }); // original untouched
  });

  it("seeds a full roster as present", () => {
    expect(defaultDraft(["a", "b"])).toEqual({ a: "present", b: "present" });
  });
});