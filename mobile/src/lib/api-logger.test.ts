import { createLoggingFetch } from "@/lib/api-logger";

const ORIGIN = "https://example.supabase.co";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

let debugSpy: jest.SpyInstance;
const realFetch = globalThis.fetch;

beforeEach(() => {
  debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});
});

afterEach(() => {
  globalThis.fetch = realFetch;
  debugSpy.mockRestore();
});

describe("createLoggingFetch (dev-only interceptor)", () => {
  it("returns undefined outside __DEV__ so production builds carry no logging", () => {
    const dev = (globalThis as { __DEV__?: boolean }).__DEV__;
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    try {
      expect(createLoggingFetch(ORIGIN)).toBeUndefined();
    } finally {
      (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
    }
  });

  it("passes the request through unchanged and logs method, path, and status", async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(200, { ok: true }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const logged = createLoggingFetch(ORIGIN);
    expect(logged).toBeDefined();
    const response = await logged!(`${ORIGIN}/rest/v1/classes?select=id`, { method: "GET" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(debugSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\[api\] GET \/rest\/v1\/classes\?select=id → 200 \(\d+ms\)/),
    );
  });

  it("strips the origin and logs the error body for non-2xx responses", async () => {
    globalThis.fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse(403, { code: "classpulse.school_blocked" })) as unknown as typeof fetch;

    const logged = createLoggingFetch(ORIGIN)!;
    const response = await logged(`${ORIGIN}/rest/v1/rpc/submit_attendance`, { method: "POST" });

    expect(response.status).toBe(403);
    expect(debugSpy).toHaveBeenCalledWith(
      expect.stringMatching(/POST \/rest\/v1\/rpc\/submit_attendance → 403 .*classpulse\.school_blocked/),
    );
  });

  it("logs POST request bodies for non-GET calls", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue(jsonResponse(201, {})) as unknown as typeof fetch;

    const logged = createLoggingFetch(ORIGIN)!;
    await logged(`${ORIGIN}/auth/v1/token?grant_type=password`, {
      method: "POST",
      body: JSON.stringify({ email: "priya@demo.test" }),
    });

    expect(debugSpy).toHaveBeenCalledWith(expect.stringMatching(/body: .*priya@demo\.test/));
  });

  it("rethrows network failures after logging them", async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new TypeError("Network request failed")) as unknown as typeof fetch;

    const logged = createLoggingFetch(ORIGIN)!;
    await expect(logged(`${ORIGIN}/rest/v1/classes`)).rejects.toThrow("Network request failed");
    expect(debugSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\[api\] GET \/rest\/v1\/classes ✖ network: .*Network request failed/),
    );
  });
});
