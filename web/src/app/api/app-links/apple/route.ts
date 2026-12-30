// iOS Universal Links verification (#79): answers
// /.well-known/apple-app-site-association (via next.config rewrite) with the
// applinks statement that lets iOS open /invite links in the app. The Apple
// team ID comes from the Developer account (public identifier, not a
// secret) and is served as NEXT_PUBLIC_ env.
//
// Unset env → 404: Universal Links stay off until the operator supplies the
// team ID (RELEASE_CHECKLIST one-time gate) — the safe not-configured-yet
// state. Apple's verifier requires a direct 200 with application/json; the
// internal rewrite adds no external redirect.

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const APP_ID = "com.shifaurrehman.classpulse";

export function GET() {
  const teamId = process.env.NEXT_PUBLIC_APP_LINKS_APPLE_TEAM_ID?.trim();
  if (!teamId) {
    return NextResponse.json(
      { error: "Apple team ID not configured" },
      { status: 404 },
    );
  }
  if (!/^[A-Z0-9]{10}$/.test(teamId)) {
    return NextResponse.json(
      { error: "Apple team ID is malformed (expect 10-character uppercase)" },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      applinks: {
        apps: [],
        details: [
          {
            appIDs: [`${teamId}.${APP_ID}`],
            components: [{ "/": "/invite", comment: "Teacher invitations (#79)" }],
          },
        ],
      },
    },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
