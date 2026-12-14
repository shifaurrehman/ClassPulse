import { defineConfig } from "@playwright/test";

/**
 * E2E journeys against the seeded LOCAL Supabase stack (TEST_STRATEGY.md:
 * never production). Next 16 allows only one dev server per project, so the
 * suite reuses the developer's running `next dev` on :3000 (journeys are
 * read-only); CI starts its own. globalSetup reseeds demo data first.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "line" : "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/login",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  globalSetup: "./e2e/global-setup.ts",
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { storageState: "e2e/.auth/principal.json" },
      dependencies: ["setup"],
    },
  ],
});
