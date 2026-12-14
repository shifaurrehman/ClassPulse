import { expect, test } from "@playwright/test";

/**
 * Critical web journeys against the seeded local stack (F-numbers in docs).
 * The principal session is pre-authenticated by e2e/auth.setup.ts.
 */

async function enterDemoValleySchool(page: import("@playwright/test").Page) {
  await page.goto("/schools");
  await page.getByText("Demo Valley School").first().click();
  await page.waitForURL(/\/s\/[0-9a-f-]+\/dashboard/);
}

test("principal dashboard renders seeded KPIs and teacher summary", async ({ page }) => {
  await enterDemoValleySchool(page);

  await expect(page.getByRole("heading", { name: /good (morning|afternoon|evening)/i })).toBeVisible();
  await expect(page.getByText("Students Present")).toBeVisible();
  await expect(page.getByText("Teachers Present").first()).toBeVisible();
  await expect(page.getByText(/of 2 teachers/).first()).toBeVisible();
  await expect(page.getByText("Recent Activity")).toBeVisible();
  // The seeded stack has sessions today, so rate KPIs render as percentages.
  await expect(page.getByText(/\d+(\.\d+)?%/).first()).toBeVisible();
  await expect(page.locator(".recharts-wrapper").first()).toBeVisible(); // 7-day chart
});

test("attendance day view shows submitted classes and teacher tab", async ({ page }) => {
  await enterDemoValleySchool(page);
  await page.getByRole("link", { name: "Attendance" }).click();
  await page.waitForURL(/\/attendance/);

  await expect(page.getByRole("tab", { name: "Day view" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Teachers" })).toBeVisible();
  await expect(page.getByText(/submitted/i).first()).toBeVisible();
});

test("students page filters by class and searches by name", async ({ page }) => {
  await enterDemoValleySchool(page);
  await page.getByRole("link", { name: "Students" }).click();
  await page.waitForURL(/\/students/);

  // Class filter and name search both exist (F-feature: students filters)
  await expect(page.getByPlaceholder(/search/i).first()).toBeVisible();
  await expect(page.getByRole("combobox").first()).toBeVisible();

  // Search narrows the roster: every visible row mentions the query
  await page.getByPlaceholder(/search/i).first().fill("a");
  await page.waitForTimeout(600);
  const rows = page.locator("tbody tr");
  expect(await rows.count()).toBeGreaterThan(0);
  for (const row of await rows.all()) {
    await expect(row).toContainText(/a/i);
  }
});

test("reports: preset range, KPI strip, and CSV export download", async ({ page }) => {
  await enterDemoValleySchool(page);
  await page.getByRole("link", { name: "Reports" }).click();
  await page.waitForURL(/\/reports/);

  await expect(page.getByText("Date recorded").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /export csv/i })).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /export csv/i }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^classpulse-student-attendance-/);
});

// The chromium project authenticates as the principal via storageState — the
// teacher journey must start from a truly empty session.
test.describe("teacher", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("web is read-only with the correct nav", async ({ page }) => {
    test.setTimeout(150_000); // first-compile of login/settings routes in dev

    await page.goto("/login");
    await page.locator('input[type="email"]').fill("taylor@demo.test");
    await page.locator('input[type="password"]').fill("demo-password-1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForSelector("text=My Schools");
    await page.getByText("Demo Valley School").first().click();
    await page.waitForURL(/\/dashboard/);

    // F16: no Students / Teachers / Reports for teachers
    for (const hidden of ["Students", "Teachers", "Reports"]) {
      await expect(page.getByRole("link", { name: hidden, exact: true })).toHaveCount(0);
    }

    // exact: the billing banner also links to Settings ("Settings → Billing")
    await page.getByRole("link", { name: "Settings", exact: true }).click();
    await page.waitForURL(/\/settings/);
    await expect(page.getByText(/only principals can change school settings/i)).toBeVisible();
    await expect(page.locator("#school-name")).toBeDisabled();
  });
});
