# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: journeys.spec.ts >> attendance day view shows submitted classes and teacher tab
- Location: e2e/journeys.spec.ts:27:1

# Error details

```
Test timeout of 90000ms exceeded.
```

```
Error: page.waitForURL: Test timeout of 90000ms exceeded.
=========================== logs ===========================
waiting for navigation until "load"
============================================================
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e2]:
    - complementary [ref=e3]:
      - generic [ref=e4]: ClassPulse
      - generic [ref=e14]:
        - paragraph [ref=e15]: Demo Valley School
        - paragraph [ref=e16]: Principal
      - navigation "School navigation" [ref=e17]:
        - link "Dashboard" [ref=e18] [cursor=pointer]:
          - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/dashboard
        - link "Classes" [ref=e24] [cursor=pointer]:
          - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/classes
        - link "Students" [ref=e30] [cursor=pointer]:
          - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/students
        - link "Teachers" [ref=e36] [cursor=pointer]:
          - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/teachers
        - link "Attendance" [active] [ref=e49] [cursor=pointer]:
          - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/attendance
        - link "Reports" [ref=e53] [cursor=pointer]:
          - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/reports
        - link "Settings" [ref=e56] [cursor=pointer]:
          - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/settings
      - generic [ref=e60]:
        - button "PR Priya Principal" [ref=e61]:
          - generic [ref=e62]: PR
          - generic [ref=e63]: Priya Principal
        - button "Toggle color theme" [ref=e64]
    - main [ref=e66]:
      - generic [ref=e67]:
        - generic [ref=e68]:
          - heading "Good morning, Demo Valley School" [level=1] [ref=e69]
          - paragraph [ref=e70]:
            - generic [ref=e71]: Mon, Dec 14, 2026
            - generic [ref=e72]: Asia/Karachi
        - generic [ref=e74]:
          - generic [ref=e75]:
            - generic [ref=e76]:
              - generic [ref=e77]: Attendance rate
              - generic [ref=e83]: −7 pp
            - generic [ref=e88]:
              - generic [ref=e89]: 87%
              - application [ref=e93]
          - generic [ref=e102]:
            - generic [ref=e103]:
              - generic [ref=e104]: Students Present
              - generic [ref=e112]: −6
            - generic [ref=e117]:
              - generic [ref=e118]: "9"
              - application [ref=e122]
          - generic [ref=e131]:
            - generic [ref=e132]:
              - generic [ref=e133]: Students Absent
              - generic [ref=e141]: "+1"
            - generic [ref=e146]:
              - generic [ref=e147]: "2"
              - application [ref=e151]
          - generic [ref=e160]:
            - generic [ref=e161]: Teachers Present
            - generic [ref=e170]:
              - text: "1"
              - generic [ref=e171]: 1 of 2 teachers
          - generic [ref=e176]:
            - generic [ref=e177]: Teachers Absent
            - generic [ref=e187]:
              - text: "1"
              - generic [ref=e188]: 1 of 2 teachers
        - generic [ref=e193]:
          - generic [ref=e194]:
            - generic [ref=e195]:
              - generic [ref=e196]:
                - generic [ref=e197]: Last 7 days
                - generic [ref=e198]: Daily attendance composition (Dec 8 – Dec 14).
              - generic [ref=e199]:
                - generic [ref=e200]: Absent
                - generic [ref=e202]: Late
                - generic [ref=e204]: Present
            - application [ref=e211]:
              - generic [ref=e282]:
                - generic [ref=e283]:
                  - generic [ref=e284]: Dec 8
                  - generic [ref=e286]: Dec 9
                  - generic [ref=e288]: Dec 10
                  - generic [ref=e290]: Dec 11
                  - generic [ref=e292]: Dec 12
                  - generic [ref=e294]: Dec 13
                  - generic [ref=e296]: Dec 14
                - generic [ref=e298]:
                  - generic [ref=e299]: "0"
                  - generic [ref=e301]: "5"
                  - generic [ref=e303]: "10"
                  - generic [ref=e305]: "15"
                  - generic [ref=e307]: "20"
          - generic [ref=e309]:
            - generic [ref=e311]:
              - generic [ref=e312]:
                - generic [ref=e313]: Recent Activity
                - generic [ref=e314]: Submissions and corrections from the last 7 days.
              - generic [ref=e315]:
                - button "On-Time" [pressed] [ref=e316]
                - button "7d Log" [ref=e317]
            - generic [ref=e318]:
              - generic [ref=e319]:
                - img "Attendance today" [ref=e320]:
                  - generic:
                    - generic: 87%
                    - generic: Attendance today
                - generic [ref=e324]:
                  - generic [ref=e325]:
                    - generic [ref=e326]: Logged
                    - generic [ref=e327]:
                      - text: "25"
                      - generic [ref=e328]: / 28
                  - generic [ref=e329]:
                    - generic [ref=e330]: On-Time
                    - generic [ref=e331]: 87%
                  - generic [ref=e332]:
                    - generic [ref=e333]: Pending
                    - generic [ref=e334]: 1 class
              - list [ref=e335]:
                - listitem [ref=e336]:
                  - link "Attendance submitted — Grade 8 - D Sun, Dec 13, 2026 · 3:27 AM" [ref=e337] [cursor=pointer]:
                    - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/attendance?session=4a398556-a6ed-4c5f-845a-352939f02ad0
                    - generic [ref=e342]:
                      - generic [ref=e343]: Attendance submitted — Grade 8 - D
                      - generic [ref=e344]: Sun, Dec 13, 2026 · 3:27 AM
                - listitem [ref=e345]:
                  - link "Attendance submitted — Grade 7 - C Sun, Dec 13, 2026 · 3:27 AM" [ref=e346] [cursor=pointer]:
                    - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/attendance?session=cb4e5d00-6a39-4ca6-b841-9a0e5afaca9d
                    - generic [ref=e351]:
                      - generic [ref=e352]: Attendance submitted — Grade 7 - C
                      - generic [ref=e353]: Sun, Dec 13, 2026 · 3:27 AM
                - listitem [ref=e354]:
                  - link "Attendance submitted — Grade 6 - B Sun, Dec 13, 2026 · 3:27 AM" [ref=e355] [cursor=pointer]:
                    - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/attendance?session=c151937a-ac3e-47d1-b665-2fcdee0d9f35
                    - generic [ref=e360]:
                      - generic [ref=e361]: Attendance submitted — Grade 6 - B
                      - generic [ref=e362]: Sun, Dec 13, 2026 · 3:27 AM
                - listitem [ref=e363]:
                  - link "Attendance submitted — Grade 5 - A Sun, Dec 13, 2026 · 3:27 AM" [ref=e364] [cursor=pointer]:
                    - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/attendance?session=cdda7886-cdeb-47ed-8956-f5929750e104
                    - generic [ref=e369]:
                      - generic [ref=e370]: Attendance submitted — Grade 5 - A
                      - generic [ref=e371]: Sun, Dec 13, 2026 · 3:27 AM
              - link "View all activity" [ref=e372] [cursor=pointer]:
                - /url: /s/27ba762d-a8d0-4078-b3f9-cb4502f233ec/attendance
  - region "Notifications alt+T"
  - generic [ref=e375]:
    - generic [ref=e376]: Drag to move the badge to another corner. To move it with a keyboard, open Preferences and choose Position.
    - button "Open Next.js Dev Tools" [ref=e379]
  - alert [ref=e383]: Good evening, ClassPulse
  - generic [aria-hidden] [ref=e384]: "0"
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
> 30 |   await page.waitForURL(/\/attendance/);
     |              ^ Error: page.waitForURL: Test timeout of 90000ms exceeded.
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
  84 |     await page.getByText("Demo Valley School").first().click();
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