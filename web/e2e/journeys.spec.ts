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

// The root route is the public landing for logged-out visitors (#42); a
// signed-in session must still land in-app.
test("signed-in root route redirects to the schools list", async ({ page }) => {
  test.setTimeout(150_000); // first-compile of the / route in dev

  await page.goto("/");
  await page.waitForURL(/\/schools/);
  await expect(page).toHaveURL(/\/schools/);
});

// #77 (F04/F05): RLS lets a member read co-memberships within a school, so
// the schools list must scope to the caller's profile — exactly one entry
// per school, carrying the caller's own role.
test("principal sees exactly one entry per school with their own role", async ({ page }) => {
  await page.goto("/schools");

  const card = page.getByRole("button", { name: /demo valley school/i });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Principal");
  await expect(card).not.toContainText("Teacher");
  // #78: created_at is a live timestamptz — the footer must be a real
  // month/year label, never "Invalid Date".
  await expect(card.getByText(/Member since [A-Z][a-z]{2} \d{4}/)).toBeVisible();
});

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

test("reports: class comparison, drill-downs, and scoped CSV export", async ({ page }) => {
  await enterDemoValleySchool(page);
  await page.getByRole("link", { name: "Reports" }).click();
  await page.waitForURL(/\/reports/);

  // Default tab: Classes (all-classes comparison).
  await expect(page.getByText("Class Comparison")).toBeVisible();
  await expect(page.getByText("Grade 5 - A").first()).toBeVisible();

  // Class drill-down: per-student breakdown + session log, then back.
  await page.getByText("Grade 5 - A").first().click();
  await expect(page.getByText("Session Log")).toBeVisible();
  await expect(page.getByText(/class report · /i)).toBeVisible();
  await page.getByRole("button", { name: /all classes/i }).click();
  await expect(page.getByText("Class Comparison")).toBeVisible();

  // Students tab: the at-risk table + CSV export scoped to it.
  await page.getByRole("tab", { name: "Students" }).click();
  await expect(page.getByText("Date recorded").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /export csv/i })).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /export csv/i }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^classpulse-student-attendance-/);

  // Student drill-down: day-by-day timeline.
  await page.getByRole("row").filter({ hasText: "%" }).first().click();
  await expect(page.getByText(/attendance by day/i)).toBeVisible();
  await page.getByRole("button", { name: /all students/i }).click();
  await expect(page.getByText("Date recorded").first()).toBeVisible();

  // Teachers tab: submission-discipline columns.
  await page.getByRole("tab", { name: "Teachers" }).click();
  await expect(page.getByText("Submissions").first()).toBeVisible();
  await expect(page.getByText("On-time").first()).toBeVisible();
});

// The chromium project authenticates as the principal via storageState — the
// teacher journeys must start from a truly empty session.
test.describe("teacher", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  async function loginTaylor(page: import("@playwright/test").Page) {
    await page.goto("/login");
    await page.locator('input[type="email"]').fill("taylor@demo.test");
    await page.locator('input[type="password"]').fill("demo-password-1");
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForSelector("text=My Schools");
    await page.getByText("Demo Valley School").first().click();
    await page.waitForURL(/\/dashboard/);
  }

  // #77 mirror of the principal check above: the co-taught school appears
  // once, with the teacher's own role.
  test("teacher sees exactly one entry per school with their own role", async ({ page }) => {
    test.setTimeout(150_000); // first-compile of login routes in dev

    await page.goto("/login");
    await page.locator('input[type="email"]').fill("taylor@demo.test");
    await page.locator('input[type="password"]').fill("demo-password-1");
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForSelector("text=My Schools");

    const card = page.getByRole("button", { name: /demo valley school/i });
    await expect(card).toHaveCount(1);
    await expect(card).toContainText("Teacher");
    await expect(card).not.toContainText("Principal");
  });

  test("web shows the correct nav and gating for teachers", async ({ page }) => {
    test.setTimeout(150_000); // first-compile of login/settings routes in dev

    await loginTaylor(page);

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

  // AD-25 parity: Teachers submit attendance on web too (F12) — Take attendance
  // is the default tab; the whole-school Day view stays (read-only).
  test("submits attendance on web and lands in the read-only state", async ({ page }) => {
    test.setTimeout(150_000);

    await loginTaylor(page);
    await page.getByRole("link", { name: "Attendance" }).click();
    await page.waitForURL(/\/attendance/);

    await expect(page.getByRole("tab", { name: "Take attendance" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Day view" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "History" })).toBeVisible();
    // The Teachers tab (AD-19 submission) stays principal/VP-only.
    await expect(page.getByRole("tab", { name: "Teachers" })).toHaveCount(0);

    // 6-B is taylor's class today; the seed leaves it unsubmitted for this
    // journey (a retry or prior run simply sees it already submitted).
    await page.getByRole("button", { name: "Grade 6 - B" }).click();
    const submitButton = page.getByRole("button", { name: "Submit attendance" });
    const closeButton = page.getByRole("button", { name: "Close" });
    await expect(submitButton.or(closeButton)).toBeVisible();

    if (await submitButton.isVisible()) {
      // Roster defaults present (AR-03); one cycle marks Hassan Raza absent.
      await expect(page.getByRole("button", { name: /Hassan Raza: Present/i })).toBeVisible();
      await page.getByRole("button", { name: /Hassan Raza: Present/i }).click();
      await expect(page.getByRole("button", { name: /Hassan Raza: Absent/i })).toBeVisible();

      await submitButton.click();
      // Invalidation flips the panel into the read-only drill-down (AR-05):
      // the submitted session renders with no submission surface.
      await expect(closeButton).toBeVisible();
      await expect(page.getByText(/Grade 6 - B · /)).toBeVisible();
    }

    // The submitted session is read-only: the roster renders with no
    // submission surface (F14 drill-down; Correct is principal-only).
    await expect(page.getByText("Hassan Raza")).toBeVisible();
    await expect(submitButton).toHaveCount(0);

    // The teacher's Day view (kept, read-only) now shows 6-B submitted.
    await page.getByRole("tab", { name: "Day view" }).click();
    const rowSixB = page.getByRole("row").filter({ hasText: "Grade 6 - B" });
    await expect(rowSixB).toBeVisible();
    await expect(rowSixB.getByText("Submitted")).toBeVisible();
  });
});
