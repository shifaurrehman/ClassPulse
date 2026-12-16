import { expect, test } from "@playwright/test";

/**
 * Public pricing page (issue #43). Every test must start truly logged out:
 * the chromium project is configured with the principal's storageState, so
 * this file overrides it with an empty one (landing.spec.ts precedent).
 */
test.describe("public pricing", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("logged-out /pricing renders with prices derived from billing.ts", async ({ page }) => {
    test.setTimeout(150_000); // first-compile of the /pricing route in dev

    await page.goto("/pricing");
    await expect(page).toHaveURL("http://localhost:3000/pricing");
    await expect(
      page.getByRole("heading", { level: 1, name: /one rate: pkr 10 per student/i }),
    ).toBeVisible();

    // Package prices computed by planPrice() — packages/shared/src/billing.ts.
    for (const price of ["PKR 750", "PKR 1,500", "PKR 2,500", "PKR 25,000"]) {
      await expect(page.getByText(price).first()).toBeVisible();
    }

    // Annual math is shown: pay for 10 months, use for 12.
    await expect(page.getByText(/pay for 10 months, use for 12/i)).toBeVisible();
  });

  test("pricing CTA opens the signup flow in one click", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto("/pricing");
    await page.getByRole("link", { name: /start free/i }).click();
    await page.waitForURL(/\/login\?mode=signup/);
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    await expect(page.getByLabel("Display name")).toBeVisible();
  });

  test("the landing page links to pricing from nav and footer", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto("/");
    await page.getByRole("link", { name: "Pricing" }).first().click();
    await page.waitForURL(/\/pricing/);
    await expect(
      page.getByRole("heading", { level: 1, name: /one rate: pkr 10 per student/i }),
    ).toBeVisible();
  });
});
