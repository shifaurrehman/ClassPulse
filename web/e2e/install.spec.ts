import { expect, test } from "@playwright/test";

/**
 * Public teacher install page (issue #44). Empty storageState — the chromium
 * project defaults to the principal's session.
 */
test.describe("public install page", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("logged-out /install renders with the APK link and numbered steps", async ({ page }) => {
    test.setTimeout(150_000); // first-compile of the /install route in dev

    await page.goto("/install");
    await expect(page).toHaveURL("http://localhost:3000/install");
    await expect(
      page.getByRole("heading", { level: 1, name: /get classpulse on your android phone/i }),
    ).toBeVisible();

    // The APK link points at the live EAS artifact (#47) — https, never dead.
    const apk = page.getByRole("link", { name: /download the android app/i });
    await expect(apk).toBeVisible();
    await expect(apk).toHaveAttribute("href", /^https:\/\//);

    // The allow-unknown-sources nudge is the step teachers get stuck on.
    await expect(page.getByText(/allow installs from your browser/i)).toBeVisible();
    await expect(page.getByText(/email your principal used to invite you/i)).toBeVisible();
  });

  test("the landing footer links to the install page", async ({ page }) => {
    test.setTimeout(150_000);

    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: "Install the app" }).click();
    await page.waitForURL(/\/install/);
    await expect(page.getByRole("heading", { level: 1, name: /get classpulse/i })).toBeVisible();
  });
});
