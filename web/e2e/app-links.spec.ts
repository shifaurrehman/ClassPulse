import { expect, test } from "@playwright/test";

/**
 * App Links verification endpoints (#79). Google's and Apple's verifiers
 * fetch these paths unauthenticated and require a direct response — a login
 * redirect (307) silently breaks deep-link verification, so these specs pin
 * the proxy allow-list. Locally the env identifiers are unset, so the direct
 * response is 404 — exactly the not-configured-yet state; production serves
 * the statements once the env vars are set.
 */

test.use({ storageState: { cookies: [], origins: [] } });

for (const path of ["/.well-known/assetlinks.json", "/.well-known/apple-app-site-association"]) {
  test(`${path} answers directly, never a login redirect`, async ({ request }) => {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
    expect(response.headers()["content-type"]).toContain("application/json");
  });
}
