import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { test as setup } from "@playwright/test";

const STATE_DIR = path.join(__dirname, ".auth");

/** Log in once as the seeded principal and persist the session for all journeys. */
setup("authenticate as principal", async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill("principal@demo.test");
  await page.locator('input[type="password"]').fill("demo-password-1");
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForSelector("text=My Schools", { timeout: 30_000 });

  await mkdir(STATE_DIR, { recursive: true });
  await writeFile(
    path.join(STATE_DIR, "principal.json"),
    JSON.stringify(await page.context().storageState()),
  );
});
