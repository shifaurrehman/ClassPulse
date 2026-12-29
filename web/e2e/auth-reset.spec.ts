import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

/**
 * Password-reset journey (#80, F01): the emailed link must land on
 * /login?update=1 (not the site root), the new-password form must accept a
 * password, and the user must be able to sign in with it. The local stack's
 * Mailpit (127.0.0.1:54324) intercepts the reset email; its API yields the
 * link. A fresh throwaway account is used so seeded journeys are unaffected.
 */

const MAILPIT = "http://127.0.0.1:54324/api/v1";

// The same stack coordinates the dev server uses (web/.env.local is written
// by hand locally and by CI's setup-local-stack action).
function stackEnv(): { url: string; anonKey: string } {
  const file = readFileSync(path.join(__dirname, "../.env.local"), "utf8");
  const url = /^NEXT_PUBLIC_SUPABASE_URL=(.+)$/m.exec(file)?.[1]?.trim();
  const anonKey = /^NEXT_PUBLIC_SUPABASE_ANON_KEY=(.+)$/m.exec(file)?.[1]?.trim();
  if (!url || !anonKey) throw new Error("web/.env.local is missing Supabase stack values");
  return { url, anonKey };
}

test.use({ storageState: { cookies: [], origins: [] } });

async function latestResetLink(toEmail: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await fetch(`${MAILPIT}/messages?limit=5`);
    const { messages = [] } = (await response.json()) as {
      messages?: { ID: string; To: { Address: string }[]; Subject: string }[];
    };
    const hit = messages.find(
      (m) =>
        m.To.some((t) => t.Address.toLowerCase() === toEmail) &&
        /reset your password/i.test(m.Subject),
    );
    if (hit) {
      const detail = (await (
        await fetch(`${MAILPIT}/message/${hit.ID}`)
      ).json()) as { HTML: string; Text: string };
      const body = detail.HTML || detail.Text;
      const match = body?.match(/https?:\/\/[^\s"'<>]+token=[^\s"'<>]+/);
      if (match) return match[0].replace(/&amp;/g, "&");
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No reset email for ${toEmail} in Mailpit within 10s`);
}

test("reset link reaches the update form and the new password signs in", async ({ page }) => {
  test.setTimeout(150_000); // first-compile of the /login route in dev

  const email = `reset-e2e-${Date.now()}@demo.test`;
  const firstPassword = "demo-password-1";
  const newPassword = "demo-password-2";

  // Sign up a throwaway account directly against the local stack's auth API
  // (no confirmation required locally) — keeps seeded users untouched.
  const { url, anonKey } = stackEnv();
  const signup = await fetch(`${url}/auth/v1/signup`, {
    method: "POST",
    headers: { apikey: anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: firstPassword }),
  });
  expect(signup.ok).toBeTruthy();

  // Request the reset from the web app so redirectTo is the real origin.
  await page.goto("/login?reset=1");
  await page.locator("#rs-email").fill(email);
  await page.getByRole("button", { name: /send reset link/i }).click();
  await expect(page.getByText(/reset link sent/i)).toBeVisible();

  // The emailed link must point at /login?update=1 — the #80 regression was
  // GoTrue falling back to the site root because the origin wasn't allowed.
  // The redirect target rides URL-encoded inside the verify link.
  const link = await latestResetLink(email);
  expect(decodeURIComponent(link)).toContain("/login?update=1");

  // Follow it: the recovery tokens establish a session and the update form
  // renders (the ?update=1 mode bypasses the signed-in redirect).
  await page.goto(link);
  await expect(page.getByRole("heading", { name: /choose a new password/i })).toBeVisible();

  await page.locator("#up-password").fill(newPassword);
  await page.getByRole("button", { name: /^update password/i }).click();
  await expect(page.getByText(/password updated/i)).toBeVisible();
  await page.waitForURL(/\/schools/);

  // The recovery session lives in localStorage, not cookies — sign out
  // through the app so the next sign-ins start from a clean state.
  await page.getByRole("button", { name: /sign out/i }).click();
  await page.waitForURL(/\/login/);

  // The old password is dead; the new one signs in.
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(firstPassword);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByText(/invalid email or password/i)).toBeVisible();

  await page.locator('input[type="password"]').fill(newPassword);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/schools/);
  await expect(page.getByRole("heading", { name: /my schools/i })).toBeVisible();
});
