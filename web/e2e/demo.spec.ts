import { expect, test } from "@playwright/test";

/**
 * Public read-only demo school (issue #51). Empty storageState — the demo
 * must render for anonymous visitors with no signup and no redirect.
 */
test.describe("public demo school", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("logged-out /demo renders the sample school read-only", async ({ page }) => {
    test.setTimeout(150_000); // first-compile of the /demo route family

    await page.goto("/demo");
    await expect(page).toHaveURL("http://localhost:3000/demo");
    // Persistent Sample marking (#51's acceptance).
    await expect(page.getByText(/sample school — read-only/i)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Demo Valley School" })).toBeVisible();
    await expect(
      page.getByRole("main").getByText("Attendance", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Students present")).toBeVisible();
    await expect(page.getByText("Recent activity")).toBeVisible();
  });

  test("the demo surfaces navigate: attendance, students, reports", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto("/demo");
    await page.getByRole("link", { name: "Attendance" }).click();
    await page.waitForURL(/\/demo\/attendance/);
    await expect(page.getByText(/Day view/i)).toBeVisible();
    await expect(page.getByText("Submitted").first()).toBeVisible();

    await page.getByRole("link", { name: "Students" }).click();
    await page.waitForURL(/\/demo\/students/);
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.getByText(/active ·/i)).toBeVisible();

    await page.getByRole("link", { name: "Reports" }).click();
    await page.waitForURL(/\/demo\/reports/);
    // Class comparison renders through the same shared aggregation the
    // product's reports use.
    await expect(page.getByText("Class comparison", { exact: false })).toBeVisible();
    await expect(page.getByText("Grade 5 - A").first()).toBeVisible();
    await expect(page.getByText("At-risk students")).toBeVisible();
  });

  test("the landing reaches the demo in one click, no signup", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto("/");
    await page.getByRole("link", { name: /try the demo school/i }).click();
    await page.waitForURL(/\/demo$/);
    await expect(page.getByText(/sample school — read-only/i)).toBeVisible();
  });
});
