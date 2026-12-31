import { expect, test } from "@playwright/test";

/**
 * Mobile-web readiness guard (web-first priority, 2026-12-31): with the
 * Android app's deployment deferred, teachers reach ClassPulse through phone
 * browsers, so every route must lay out inside a 390px viewport with no
 * page-level horizontal scroll. Wide tables may scroll inside their own
 * `overflow-x-auto` cards; the page itself may not.
 *
 * Regression history this locks out: the settings two-column grid's items
 * (min-width:auto) refused to shrink below content min-content (+10px), and
 * the reports From/To date row was rigid (+19px).
 */
test.describe("mobile viewport (390px) — school routes", () => {
  test.use({ storageState: "e2e/.auth/principal.json", viewport: { width: 390, height: 844 } });

  for (const seg of [
    "dashboard",
    "attendance",
    "students",
    "classes",
    "teachers",
    "reports",
    "fees",
    "settings",
  ]) {
    test(`school ${seg} has no horizontal overflow`, async ({ page }) => {
      test.setTimeout(150_000); // first-compile of the route family

      await page.goto("/schools");
      await page.getByText("Demo Valley School").first().click();
      await page.waitForURL(/\/s\/[0-9a-f-]+\/dashboard/);
      await page.waitForLoadState("networkidle");

      await page.goto(page.url().replace(/\/dashboard.*/, `/${seg}`));
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${seg} overflows a 390px viewport`).toBeLessThanOrEqual(0);
    });
  }

});

test.describe("mobile viewport (390px) — public routes", () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 } });

  for (const path of ["/", "/pricing", "/privacy", "/terms", "/demo", "/login"]) {
    test(`public ${path} has no horizontal overflow`, async ({ page }) => {
      test.setTimeout(150_000);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} overflows a 390px viewport`).toBeLessThanOrEqual(0);
    });
  }
});
