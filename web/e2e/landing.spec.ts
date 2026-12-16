import { expect, test } from "@playwright/test";

/**
 * Public landing (issue #42). Every test must start truly logged out: the
 * chromium project is configured with the principal's storageState, so this
 * file overrides it with an empty one (teacher-block precedent in
 * journeys.spec.ts).
 */
test.describe("public landing", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("logged-out / renders the landing with no auth redirect", async ({ page }) => {
    test.setTimeout(150_000); // first-compile of the / route in dev

    await page.goto("/");
    await expect(page).toHaveURL("http://localhost:3000/");
    await expect(
      page.getByRole("heading", { level: 1, name: /attendance your teachers will actually submit/i }),
    ).toBeVisible();
    // Price is stated as a plain fact (audit §4.5: no competitive claims).
    await expect(page.getByText("PKR 10 per student / month")).toBeVisible();
  });

  test("primary CTA opens the signup flow in one click", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto("/");
    await page.getByRole("link", { name: /start free/i }).click();
    await page.waitForURL(/\/login\?mode=signup/);
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    await expect(page.getByLabel("Display name")).toBeVisible();
  });

  test("theme toggle flips the landing between light and dark", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto("/");
    await page.getByRole("button", { name: "Dark mode" }).click();
    await expect(page.locator("html")).toHaveClass(/(^| )dark( |$)/);
    await page.getByRole("button", { name: "Light mode" }).click();
    await expect(page.locator("html")).not.toHaveClass(/(^| )dark( |$)/);
  });
});
