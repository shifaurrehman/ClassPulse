import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Refresh the auth session cookie and gate authenticated areas. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const { pathname } = request.nextUrl;
  // Public marketing surfaces. /demo/* is prefix-matched (its subroutes are
  // all public); the set covers exact top-level routes.
  const publicPaths = new Set(["/login", "/invite", "/", "/pricing", "/privacy", "/terms", "/install"]);
  const isDemoRoute = pathname === "/demo" || pathname.startsWith("/demo/");
  // App Links verification files (#79): Google/Apple verifiers fetch these
  // unauthenticated and REQUIRE a direct 200 (no redirect) — a login bounce
  // here silently breaks deep-link verification.
  const isAppLinksFile =
    pathname === "/.well-known/assetlinks.json" ||
    pathname === "/.well-known/apple-app-site-association";
  const isPublic = publicPaths.has(pathname) || isDemoRoute || isAppLinksFile;

  if (!session && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }

  if (
    session &&
    pathname === "/login" &&
    request.nextUrl.searchParams.get("update") !== "1"
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/schools";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets and Next internals.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
