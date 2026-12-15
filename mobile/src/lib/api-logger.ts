// Dev-only API logging interceptor: a fetch wrapper installed on the
// Supabase client (see lib/supabase.ts) that prints every request the app
// makes — PostgREST queries, RPC calls, auth — with method, path, status,
// and duration. Non-2xx responses and network failures also log the body.
//
// Gated to __DEV__ (Expo Go / dev server) so production builds carry no
// logging. Uses console.debug — the repo's debug-guard blocks console.log,
// and debug-level stays suppressible in Metro.
//
// Output lands in the `npx expo start` terminal (and Expo's dev-client
// logs), e.g.:
//   [api] GET /rest/v1/attendance_sessions?select=… → 200 (84ms)
//   [api] POST /rest/v1/rpc/submit_attendance → 403 (61ms) ✖ {"code":"classpulse.school_blocked",…}

const MAX_PATH = 200;
const MAX_BODY = 600;

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Wrap global fetch with request logging. Returns undefined outside dev. */
export function createLoggingFetch(
  origin: string,
): ((input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) | undefined {
  if (!__DEV__) return undefined;

  return async (input, init) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method =
      init?.method ??
      (typeof input === "string" || input instanceof URL ? "GET" : input.method) ??
      "GET";
    const path = url.startsWith(origin) ? url.slice(origin.length) : url;
    const shortPath = truncate(path, MAX_PATH);
    const requestBody =
      init?.body && typeof init.body === "string" && method !== "GET"
        ? truncate(init.body, MAX_BODY)
        : null;

    const started = Date.now();
    try {
      const response = await fetch(input, init);
      const ms = Date.now() - started;
      if (response.ok) {
        console.debug(`[api] ${method} ${shortPath} → ${response.status} (${ms}ms)`);
      } else {
        // Clone so the caller can still consume the original body.
        const errorBody = await response.clone().text().catch(() => "");
        console.debug(
          `[api] ${method} ${shortPath} → ${response.status} (${ms}ms) ✖ ${truncate(errorBody, MAX_BODY)}`,
        );
      }
      if (requestBody) {
        console.debug(`[api]   ↳ ${method} body: ${requestBody}`);
      }
      return response;
    } catch (error) {
      console.debug(
        `[api] ${method} ${shortPath} ✖ network: ${String(error)} (${Date.now() - started}ms)`,
      );
      throw error;
    }
  };
}
