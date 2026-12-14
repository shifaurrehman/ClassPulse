import { spawnSync } from "node:child_process";
import path from "node:path";

import type { FullConfig } from "@playwright/test";

/**
 * Reseed the local Supabase stack so every journey sees deterministic demo
 * data (principal/vice/taylor/morgan, Demo Valley School, sessions through
 * today). Requires the local stack running (`supabase start`).
 */
export default async function globalSetup(_config: FullConfig): Promise<void> {
  void _config;
  const repoRoot = path.resolve(__dirname, "../../");
  const seed = spawnSync("bash", ["scripts/seed_demo.sh"], { cwd: repoRoot, encoding: "utf8" });
  if (seed.status !== 0) {
    throw new Error(
      `seed_demo.sh failed (exit ${seed.status}). Is the local Supabase stack running?\n${seed.output?.join("\n")?.slice(-2000)}`,
    );
  }
}
