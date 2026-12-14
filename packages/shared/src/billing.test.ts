import { describe, expect, it } from "vitest";

import {
  formatPkr,
  GRACE_DAYS,
  planPrice,
  PLAN_PRESETS,
  selectPlanSchema,
  TRIAL_DAYS,
} from "./billing";

describe("billing math (AD-24 / PRICING_STRATEGY)", () => {
  it("packages price at exactly 10/student", () => {
    // 750 / 1,500 / 2,500 monthly — the linear-price invariant
    expect(planPrice(75, "monthly")).toBe(750);
    expect(planPrice(150, "monthly")).toBe(1500);
    expect(planPrice(250, "monthly")).toBe(2500);
  });

  it("custom seats use the same unit rate", () => {
    expect(planPrice(60, "monthly")).toBe(600);
    expect(planPrice(300, "monthly")).toBe(3000);
  });

  it("annual bills 10 months for 12 (two months free) — on everything (OQ-P3)", () => {
    expect(planPrice(250, "annual")).toBe(25_000); // Growth annual
    expect(planPrice(75, "annual")).toBe(7_500);
    expect(planPrice(120, "annual")).toBe(12_000); // custom annual
  });

  it("presets are the three documented packages", () => {
    expect(PLAN_PRESETS.map((p) => p.seats)).toEqual([75, 150, 250]);
  });

  it("constants match the decided model", () => {
    expect(TRIAL_DAYS).toBe(30);
    expect(GRACE_DAYS).toBe(10);
  });

  it("formats PKR amounts", () => {
    expect(formatPkr(25000)).toBe("PKR 25,000");
  });

  it("validates plan selection", () => {
    expect(selectPlanSchema.safeParse({ seats: 75, billing_cycle: "monthly" }).success).toBe(true);
    expect(selectPlanSchema.safeParse({ seats: 0, billing_cycle: "monthly" }).success).toBe(false);
    expect(selectPlanSchema.safeParse({ seats: 5001, billing_cycle: "annual" }).success).toBe(false);
    expect(selectPlanSchema.safeParse({ seats: 75, billing_cycle: "quarterly" }).success).toBe(false);
    expect(selectPlanSchema.safeParse({ seats: 75.5, billing_cycle: "monthly" }).success).toBe(false);
  });
});
