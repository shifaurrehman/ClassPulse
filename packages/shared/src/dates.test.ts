import { describe, expect, it } from "vitest";

import { addDays, humanDate, isoDateInTimeZone, schoolToday, shortDate } from "./dates";

describe("isoDateInTimeZone (AR-08 display helper)", () => {
  // 22:30 UTC on Dec 13 is already Dec 14 in Karachi (UTC+5)…
  it("rolls to the next day east of UTC", () => {
    expect(isoDateInTimeZone(new Date("2026-12-13T22:30:00Z"), "Asia/Karachi")).toBe("2026-12-14");
  });
  // …still Dec 13 in New York (UTC-5)
  it("stays the same day west of UTC", () => {
    expect(isoDateInTimeZone(new Date("2026-12-13T22:30:00Z"), "America/New_York")).toBe("2026-12-13");
  });
  it("formats midnight UTC as the same date everywhere on the prime meridian", () => {
    expect(isoDateInTimeZone(new Date("2026-06-15T00:00:00Z"), "UTC")).toBe("2026-06-15");
  });
  it("throws RangeError for an invalid timezone", () => {
    expect(() => isoDateInTimeZone(new Date(), "Mars/Olympus")).toThrow(RangeError);
  });
});

describe("schoolToday", () => {
  it("returns today's YYYY-MM-DD in the school timezone", () => {
    expect(schoolToday("UTC")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("addDays", () => {
  it("crosses month boundaries", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-03-31", -1)).toBe("2026-03-30");
  });
  it("handles leap years", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
  });
  it("supports multi-day and negative spans", () => {
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });
});

describe("humanDate / shortDate (UTC-stable labels)", () => {
  it("formats independent of the host timezone", () => {
    expect(humanDate("2026-12-09")).toBe("Wed, Dec 9, 2026");
    expect(shortDate("2026-12-09")).toBe("Dec 9");
  });
});
