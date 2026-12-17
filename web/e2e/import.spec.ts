import { expect, test } from "@playwright/test";

/**
 * Students → Import CSV (issue #54). Runs signed-in as the seeded principal
 * (the chromium project's default storageState); every write goes through
 * the real import flow, and the global reseed makes the journey retry-safe.
 */

const FIXTURE = "e2e/fixtures/import-students.csv";

async function enterDemoValleySchool(page: import("@playwright/test").Page) {
  await page.goto("/schools");
  await page.getByText("Demo Valley School").first().click();
  await page.waitForURL(/\/s\/[0-9a-f-]+\/dashboard/);
}

test("principal imports a CSV with per-row preview, commits, and re-runs idempotently", async ({ page }) => {
  test.setTimeout(150_000); // first-compile of the students route + dialog

  await enterDemoValleySchool(page);
  await page.getByRole("link", { name: "Students" }).click();
  await page.waitForURL(/\/students/);

  await page.getByRole("button", { name: "Import CSV" }).click();
  await page.setInputFiles('input[type="file"]', FIXTURE);

  // Preview: 2 rows create a new class + students, Hassan Raza (seeded in
  // Grade 6 - B) previews as already enrolled, the over-long name errors.
  await expect(page.getByText("2 to import")).toBeVisible();
  await expect(page.getByText("Create class + student")).toHaveCount(2);
  await expect(page.getByText("Already enrolled")).toHaveCount(1);
  await expect(page.getByText("Student name must be at most 120 characters")).toHaveCount(1);

  await page.getByRole("button", { name: /import 2 rows/i }).click();

  // Result summary tiles.
  await expect(page.getByText("Classes created")).toBeVisible();
  await expect(page.getByText("Enrollments")).toBeVisible();

  await page.getByRole("button", { name: "Done" }).click();

  // The roster shows the imported students in the created class.
  await expect(
    page.getByRole("row").filter({ hasText: "Import Student One" }),
  ).toContainText("Grade 9 - X");
  await expect(
    page.getByRole("row").filter({ hasText: "Import Student Two" }),
  ).toContainText("Grade 9 - X");

  // Idempotent re-run: the same file previews as all-skip, import disabled.
  await page.getByRole("button", { name: "Import CSV" }).click();
  await page.setInputFiles('input[type="file"]', FIXTURE);
  await expect(page.getByText("0 to import")).toBeVisible();
  await expect(page.getByText("Already enrolled")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /import 0 rows/i })).toBeDisabled();
});
