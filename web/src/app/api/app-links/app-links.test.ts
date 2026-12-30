// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";

// #79: the App Links verification endpoints. Unset env keeps verification
// off (404 — the not-configured-yet state); configured env emits exactly the
// statement shape the Android/iOS verifiers require.

import { GET as getAndroid } from "./android/route";
import { GET as getApple } from "./apple/route";

const ANDROID_ENV = "NEXT_PUBLIC_APP_LINKS_ANDROID_FINGERPRINTS";
const APPLE_ENV = "NEXT_PUBLIC_APP_LINKS_APPLE_TEAM_ID";

const ORIGINALS: Record<string, string | undefined> = {
  [ANDROID_ENV]: process.env[ANDROID_ENV],
  [APPLE_ENV]: process.env[APPLE_ENV],
};

afterEach(() => {
  for (const [key, value] of Object.entries(ORIGINALS)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("assetlinks.json endpoint (Android, #79)", () => {
  it("returns 404 while fingerprints are unset", () => {
    delete process.env[ANDROID_ENV];
    const response = getAndroid();
    expect(response.status).toBe(404);
  });

  it("emits the verification statement for the app package", async () => {
    process.env[ANDROID_ENV] =
      "AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99";
    const response = getAndroid();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = (await response.json()) as Array<{
      relation: string[];
      target: { package_name: string; sha256_cert_fingerprints: string[] };
    }>;
    expect(body).toHaveLength(1);
    expect(body[0].relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    expect(body[0].target.package_name).toBe("com.shifaurrehman.classpulse");
    expect(body[0].target.sha256_cert_fingerprints).toHaveLength(1);
  });

  it("splits comma-delimited fingerprints and rejects malformed input", () => {
    process.env[ANDROID_ENV] = " AA:BB , not-a-fingerprint ";
    const response = getAndroid();
    expect(response.status).toBe(500);
  });
});

describe("apple-app-site-association endpoint (iOS, #79)", () => {
  it("returns 404 while the team id is unset", () => {
    delete process.env[APPLE_ENV];
    const response = getApple();
    expect(response.status).toBe(404);
  });

  it("emits the applinks statement scoped to /invite", async () => {
    process.env[APPLE_ENV] = "AB12CD34EF";
    const response = getApple();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = (await response.json()) as {
      applinks: { apps: unknown[]; details: Array<{ appIDs: string[]; components: Array<{ "/": string }> }> };
    };
    expect(body.applinks.apps).toEqual([]);
    expect(body.applinks.details[0].appIDs).toEqual([
      "AB12CD34EF.com.shifaurrehman.classpulse",
    ]);
    expect(body.applinks.details[0].components[0]["/"]).toBe("/invite");
  });

  it("rejects a malformed team id", () => {
    process.env[APPLE_ENV] = "not-a-team-id";
    const response = getApple();
    expect(response.status).toBe(500);
  });
});
