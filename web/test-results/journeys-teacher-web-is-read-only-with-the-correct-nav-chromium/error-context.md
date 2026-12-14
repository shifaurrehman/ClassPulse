# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: journeys.spec.ts >> teacher >> web is read-only with the correct nav
- Location: e2e/journeys.spec.ts:76:3

# Error details

```
Test timeout of 150000ms exceeded.
```

```
Error: locator.click: Test timeout of 150000ms exceeded.
Call log:
  - waiting for getByText('Demo Valley School').first()
    - locator resolved to <div data-slot="card-title" class="font-heading font-medium group-data-[size=sm]/card:text-sm text-base">Demo Valley School</div>
  - attempting click action
    - waiting for element to be visible, enabled and stable

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - banner [ref=e3]:
      - generic [ref=e4]:
        - generic [ref=e5]: ClassPulse
        - generic [ref=e6]:
          - button "Toggle color theme" [ref=e7]
          - generic [ref=e8]: taylor@demo.test
          - button "Sign out" [ref=e9]
    - main [ref=e10]:
      - generic [ref=e11]:
        - generic [ref=e12]:
          - heading "My Schools" [level=1] [ref=e13]
          - paragraph [ref=e14]: Your Schools and your role in each.
        - button "Create a School" [ref=e15]
      - generic [ref=e16]:
        - generic [ref=e17] [cursor=pointer]:
          - generic [ref=e18]:
            - generic [ref=e19]: Demo Valley School
            - generic [ref=e20]: Principal · Asia/Karachi
          - generic [ref=e21]: Open workspace →
        - generic [ref=e22] [cursor=pointer]:
          - generic [ref=e23]:
            - generic [ref=e24]: Demo Valley School
            - generic [ref=e25]: Teacher · Asia/Karachi
          - generic [ref=e26]: Open workspace →
        - generic [ref=e27] [cursor=pointer]:
          - generic [ref=e28]:
            - generic [ref=e29]: Demo Valley School
            - generic [ref=e30]: Teacher · Asia/Karachi
          - generic [ref=e31]: Open workspace →
        - generic [ref=e32] [cursor=pointer]:
          - generic [ref=e33]:
            - generic [ref=e34]: Demo Valley School
            - generic [ref=e35]: Vice Principal · Asia/Karachi
          - generic [ref=e36]: Open workspace →
  - region "Notifications alt+T"
  - generic [ref=e39]:
    - generic [ref=e40]: Drag to move the badge to another corner. To move it with a keyboard, open Preferences and choose Position.
    - button "Open Next.js Dev Tools" [ref=e43]
  - alert [ref=e47]: My Schools
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | 
  3  | /**
  4  |  * Critical web journeys against the seeded local stack (F-numbers in docs).
  5  |  * The principal session is pre-authenticated by e2e/auth.setup.ts.
  6  |  */
  7  | 
  8  | async function enterDemoValleySchool(page: import("@playwright/test").Page) {
  9  |   await page.goto("/schools");
  10 |   await page.getByText("Demo Valley School").first().click();
  11 |   await page.waitForURL(/\/s\/[0-9a-f-]+\/dashboard/);
  12 | }
  13 | 
  14 | test("principal dashboard renders seeded KPIs and teacher summary", async ({ page }) => {
  15 |   await enterDemoValleySchool(page);
  16 | 
  17 |   await expect(page.getByRole("heading", { name: /good (morning|afternoon|evening)/i })).toBeVisible();
  18 |   await expect(page.getByText("Students Present")).toBeVisible();
  19 |   await expect(page.getByText("Teachers Present").first()).toBeVisible();
  20 |   await expect(page.getByText(/of 2 teachers/).first()).toBeVisible();
  21 |   await expect(page.getByText("Recent Activity")).toBeVisible();
  22 |   // The seeded stack has sessions today, so rate KPIs render as percentages.
  23 |   await expect(page.getByText(/\d+(\.\d+)?%/).first()).toBeVisible();
  24 |   await expect(page.locator(".recharts-wrapper").first()).toBeVisible(); // 7-day chart
  25 | });
  26 | 
  27 | test("attendance day view shows submitted classes and teacher tab", async ({ page }) => {
  28 |   await enterDemoValleySchool(page);
  29 |   await page.getByRole("link", { name: "Attendance" }).click();
  30 |   await page.waitForURL(/\/attendance/);
  31 | 
  32 |   await expect(page.getByRole("tab", { name: "Day view" })).toBeVisible();
  33 |   await expect(page.getByRole("tab", { name: "Teachers" })).toBeVisible();
  34 |   await expect(page.getByText(/submitted/i).first()).toBeVisible();
  35 | });
  36 | 
  37 | test("students page filters by class and searches by name", async ({ page }) => {
  38 |   await enterDemoValleySchool(page);
  39 |   await page.getByRole("link", { name: "Students" }).click();
  40 |   await page.waitForURL(/\/students/);
  41 | 
  42 |   // Class filter and name search both exist (F-feature: students filters)
  43 |   await expect(page.getByPlaceholder(/search/i).first()).toBeVisible();
  44 |   await expect(page.getByRole("combobox").first()).toBeVisible();
  45 | 
  46 |   // Search narrows the roster: every visible row mentions the query
  47 |   await page.getByPlaceholder(/search/i).first().fill("a");
  48 |   await page.waitForTimeout(600);
  49 |   const rows = page.locator("tbody tr");
  50 |   expect(await rows.count()).toBeGreaterThan(0);
  51 |   for (const row of await rows.all()) {
  52 |     await expect(row).toContainText(/a/i);
  53 |   }
  54 | });
  55 | 
  56 | test("reports: preset range, KPI strip, and CSV export download", async ({ page }) => {
  57 |   await enterDemoValleySchool(page);
  58 |   await page.getByRole("link", { name: "Reports" }).click();
  59 |   await page.waitForURL(/\/reports/);
  60 | 
  61 |   await expect(page.getByText("Date recorded").first()).toBeVisible();
  62 |   await expect(page.getByRole("button", { name: /export csv/i })).toBeVisible();
  63 | 
  64 |   const [download] = await Promise.all([
  65 |     page.waitForEvent("download"),
  66 |     page.getByRole("button", { name: /export csv/i }).click(),
  67 |   ]);
  68 |   expect(download.suggestedFilename()).toMatch(/^classpulse-student-attendance-/);
  69 | });
  70 | 
  71 | // The chromium project authenticates as the principal via storageState — the
  72 | // teacher journey must start from a truly empty session.
  73 | test.describe("teacher", () => {
  74 |   test.use({ storageState: { cookies: [], origins: [] } });
  75 | 
  76 |   test("web is read-only with the correct nav", async ({ page }) => {
  77 |     test.setTimeout(150_000); // first-compile of login/settings routes in dev
  78 | 
  79 |     await page.goto("/login");
  80 |     await page.locator('input[type="email"]').fill("taylor@demo.test");
  81 |     await page.locator('input[type="password"]').fill("demo-password-1");
  82 |     await page.getByRole("button", { name: "Sign in" }).click();
  83 |     await page.waitForSelector("text=My Schools");
> 84 |     await page.getByText("Demo Valley School").first().click();
     |                                                        ^ Error: locator.click: Test timeout of 150000ms exceeded.
  85 |     await page.waitForURL(/\/dashboard/);
  86 | 
  87 |     // F16: no Students / Teachers / Reports for teachers
  88 |     for (const hidden of ["Students", "Teachers", "Reports"]) {
  89 |       await expect(page.getByRole("link", { name: hidden, exact: true })).toHaveCount(0);
  90 |     }
  91 | 
  92 |     await page.getByRole("link", { name: "Settings" }).click();
  93 |     await page.waitForURL(/\/settings/);
  94 |     await expect(page.getByText(/only principals can change school settings/i)).toBeVisible();
  95 |     await expect(page.locator("#school-name")).toBeDisabled();
  96 |   });
  97 | });
  98 | 
```