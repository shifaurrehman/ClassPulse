import { describe, expect, it } from "vitest";

import {
  displayNameSchema,
  inviteTeacherSchema,
  newPasswordSchema,
  roleSchema,
  signUpSchema,
} from "./schemas";

describe("displayNameSchema", () => {
  it("accepts 1–80 characters and trims", () => {
    expect(displayNameSchema.safeParse({ display_name: "A" }).success).toBe(true);
    expect(displayNameSchema.safeParse({ display_name: "x".repeat(80) }).success).toBe(true);
    expect(displayNameSchema.parse({ display_name: "  Priya  " }).display_name).toBe("Priya");
  });
  it("rejects empty and over-long names", () => {
    expect(displayNameSchema.safeParse({ display_name: "" }).success).toBe(false);
    expect(displayNameSchema.safeParse({ display_name: "x".repeat(81) }).success).toBe(false);
    expect(displayNameSchema.safeParse({ display_name: "   " }).success).toBe(false);
  });
});

describe("newPasswordSchema", () => {
  it("requires 8+ characters on the password field", () => {
    expect(newPasswordSchema.safeParse({ password: "short", confirm: "short" }).success).toBe(false);
    expect(newPasswordSchema.safeParse({ password: "longenough1", confirm: "longenough1" }).success).toBe(true);
  });
  it("flags a confirm mismatch on the confirm path", () => {
    const result = newPasswordSchema.safeParse({ password: "longenough1", confirm: "different1" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toContain("confirm");
      expect(result.error.issues[0].message).toBe("Passwords do not match");
    }
  });
});

describe("inviteTeacherSchema", () => {
  it("normalizes the email and accepts only invitation roles", () => {
    const parsed = inviteTeacherSchema.parse({ email: "  Taylor@Demo.Test ", role: "teacher" });
    expect(parsed.email).toBe("taylor@demo.test");
    expect(inviteTeacherSchema.safeParse({ email: "a@b.co", role: "vice_principal" }).success).toBe(true);
    expect(inviteTeacherSchema.safeParse({ email: "a@b.co", role: "principal" }).success).toBe(false);
  });
  it("rejects malformed emails", () => {
    expect(inviteTeacherSchema.safeParse({ email: "not-an-email", role: "teacher" }).success).toBe(false);
  });
});

describe("roleSchema", () => {
  it("accepts exactly the three membership roles", () => {
    expect(roleSchema.options).toEqual(["principal", "vice_principal", "teacher"]);
  });
});

describe("signUpSchema password reuse", () => {
  it("shares the 8-character minimum and normalizes the email", () => {
    expect(
      signUpSchema.safeParse({ display_name: "A", email: "a@b.co", password: "short" }).success,
    ).toBe(false);
    const parsed = signUpSchema.parse({
      display_name: "A",
      email: "A@B.co",
      password: "longenough1",
    });
    expect(parsed.email).toBe("a@b.co");
  });
});
