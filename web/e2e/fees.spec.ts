import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

/**
 * School-side fees journey (F21 Phase B, #97) against the seeded local stack
 * through the REAL write paths (TD-10): structure → issue → pay → defaulter
 * → clear. The only harness intervention is rewinding invoice dates via psql
 * (the invitation-expiry precedent) — a fresh invoice can never be past due
 * on its issue day, by design.
 */

const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const PERIOD = `e2e-${Date.now()}`;

test.describe("principal fees journey", () => {
  test("structure → issue → partial → defaulter → clear, idempotent re-issue", async ({ page }) => {
    test.setTimeout(150_000); // first-compile of the fees route in dev

    await page.goto("/schools");
    await page.getByText("Demo Valley School").first().click();
    await page.waitForURL(/\/s\/[0-9a-f-]+\/dashboard/);

    // Fees is in the office nav (principal).
    await page.getByRole("link", { name: "Fees", exact: true }).click();
    await page.waitForURL(/\/fees/);
    await expect(page.getByRole("heading", { level: 1, name: "Fees" })).toBeVisible();

    // 1. Structure: create a head and assign it to every class.
    await page.getByRole("button", { name: "Add head" }).waitFor();
    const headName = `E2E Tuition ${PERIOD}`;
    await page.locator("#fee-head-name").fill(headName);
    await page.locator("#fee-head-amount").fill("2500");
    await page.getByRole("button", { name: "Add head" }).click();
    await expect(page.getByText("Fee head created.")).toBeVisible();
    await expect(page.getByText(headName).first()).toBeVisible();

    // Second combobox on the page: create-head period select is first, the
    // assign-section head select is second (journeys.spec positional precedent).
    await page.getByRole("combobox").nth(1).click();
    await page.getByRole("option", { name: new RegExp(headName) }).click();
    await page.locator("#assign-amount").fill("2500");
    await page.getByRole("button", { name: "Save assignment" }).click();
    await expect(page.getByText("Fee assignment saved.")).toBeVisible();

    // 2. Issue the period for every class (checkbox defaults to all classes
    //    for assignment; issue selects must be ticked per class).
    await page.locator("#fee-period-key").fill(PERIOD);
    const classChecks = page.locator('input[aria-label^="Issue "]');
    const classCount = await classChecks.count();
    expect(classCount).toBeGreaterThan(0);
    for (const check of await classChecks.all()) await check.check();
    await page.getByRole("button", { name: "Issue invoices" }).click();
    await expect(page.getByText(/Issued \d+ invoices?\./)).toBeVisible();

    // 3. Invoices render with derived Pending badges; record a full payment.
    await expect(page.getByRole("table").first()).toBeVisible();
    const firstRow = page.getByRole("row").filter({ hasText: /Grade| Prep/ }).first();
    await expect(firstRow).toContainText("Pending");
    await firstRow.getByRole("button", { name: "Record payment" }).click();
    await expect(page.getByRole("dialog")).toContainText("Record a payment");
    await page.getByRole("button", { name: "Record payment" }).click();
    await expect(page.getByText("Payment recorded.")).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Paid" }).first(),
    ).toBeVisible();

    // 4. Rewind the unpaid invoices of this period past due (harness-only —
    //    the RPC refuses past due dates by design) → defaulters derive.
    execSync(
      `psql "${DB}" -q -c "update public.student_fee_invoices set issued_on = current_date - 20, due_on = current_date - 10 where period_key = '${PERIOD}' and paid_amount = 0;"`,
    );
    await page.reload();
    await page.getByRole("tab", { name: "Defaulters" }).click();
    const defaulter = page.getByRole("row").filter({ hasText: /Overdue · \d+d/ }).first();
    await expect(defaulter).toBeVisible();

    // 5. Clear one defaulter with a full payment — it leaves the view.
    const defaulterText = await defaulter.innerText();
    const defaulterName = defaulterText.split("\t")[0];
    await defaulter.getByRole("button", { name: "Record payment" }).click();
    await page.getByRole("button", { name: "Record payment" }).click();
    await expect(page.getByText("Payment recorded.")).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: defaulterName }).filter({ hasText: /Overdue/ }),
    ).toHaveCount(0);

    // 6. Re-issuing the same period is idempotent: everything already exists.
    await page.locator("#fee-period-key").fill(PERIOD);
    for (const check of await page.locator('input[aria-label^="Issue "]').all()) {
      await check.check();
    }
    await page.getByRole("button", { name: "Issue invoices" }).click();
    await expect(page.getByText(/skipped/)).toBeVisible();
  });
});

test.describe("teacher isolation (AD-28)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("fees are absent from teacher nav and the page renders the office notice", async ({
    page,
  }) => {
    test.setTimeout(150_000);

    await page.goto("/login");
    await page.locator('input[type="email"]').fill("taylor@demo.test");
    await page.locator('input[type="password"]').fill("demo-password-1");
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForSelector("text=My Schools");
    await page.getByText("Demo Valley School").first().click();
    await page.waitForURL(/\/dashboard/);

    await expect(page.getByRole("link", { name: "Fees", exact: true })).toHaveCount(0);

    // Direct URL: the page itself stays honest (RLS denies the data anyway).
    await page.goto(page.url().replace(/\/dashboard.*/, "/fees"));
    await expect(page.getByText("Fees are managed by the office")).toBeVisible();
    await expect(page.getByRole("button", { name: "Add head" })).toHaveCount(0);
  });
});
