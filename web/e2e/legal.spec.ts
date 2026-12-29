import { expect, test } from "@playwright/test";

/**
 * Public legal pages + in-app legal links (issues #45 / #46). The public
 * tests override the chromium project's principal storageState with an empty
 * one; the in-app describe keeps the default (signed-in principal).
 */

async function enterDemoValleySchool(page: import("@playwright/test").Page) {
  await page.goto("/schools");
  await page.getByText("Demo Valley School").first().click();
  await page.waitForURL(/\/s\/[0-9a-f-]+\/dashboard/);
}

test.describe("public legal pages", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("logged-out /privacy renders with the residency statement", async ({ page }) => {
    test.setTimeout(150_000); // first-compile of the /privacy route in dev

    await page.goto("/privacy");
    await expect(page).toHaveURL("http://localhost:3000/privacy");
    await expect(page.getByRole("heading", { level: 1, name: /privacy policy/i })).toBeVisible();
    // Residency names the region and the email provider explicitly (#45).
    await expect(page.getByText("ap-south-1").first()).toBeVisible();
    await expect(page.getByText(/resend/i).first()).toBeVisible();
    // The student-data scope line is the honest differentiator.
    await expect(page.getByText(/nothing else/i).first()).toBeVisible();
    // #72: password resets are attributed to Supabase Auth; Resend is named
    // only for invitation delivery.
    await expect(page.getByText(/password-reset emails/i).first()).toBeVisible();
    await expect(page.getByText(/supabase auth/i).first()).toBeVisible();
    // #72: the backup statement is checklist-gated, not an entitlement claim.
    await expect(page.getByText(/public-launch checklist/i).first()).toBeVisible();
  });

  test("logged-out /terms discloses the billing block ladder", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto("/terms");
    await expect(page).toHaveURL("http://localhost:3000/terms");
    await expect(page.getByRole("heading", { level: 1, name: /terms of service/i })).toBeVisible();
    // The ladder must be contractually explicit (#46): submissions only.
    await expect(
      page.getByText(/only new attendance submissions are blocked/i),
    ).toBeVisible();
    await expect(page.getByText(/remain fully readable and usable/i)).toBeVisible();
    // #72: the notice channel is the legal/pricing pages themselves — there
    // is no in-app announcement mechanism to promise.
    await expect(
      page.getByText(/posted on this page and on our pricing page/i),
    ).toBeVisible();
    await expect(page.getByText(/announced in the app/i)).toHaveCount(0);
  });

  test("the footer cross-links the legal pages", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto("/privacy");
    await page.getByRole("contentinfo").getByRole("link", { name: "Terms" }).click();
    await page.waitForURL(/\/terms/);
    await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
    await page.waitForURL(/\/privacy/);
  });
});

test.describe("in-app legal links", () => {
  test("Settings links the policy and the terms (About + Billing)", async ({ page }) => {
    test.setTimeout(150_000);

    await enterDemoValleySchool(page);
    await page.getByRole("link", { name: "Settings", exact: true }).click();
    await page.waitForURL(/\/settings/);

    // About card (#45): policy linked from Settings.
    await expect(page.getByRole("link", { name: "Privacy policy" })).toBeVisible();
    // Terms appear both in the About card and near the principal's plan
    // selection (#46) — at least one, plus a billing-scoped one.
    await expect(page.getByRole("link", { name: "Terms of service" }).first()).toBeVisible();
    await expect(page.getByText(/subject to the/i)).toBeVisible();
  });
});
