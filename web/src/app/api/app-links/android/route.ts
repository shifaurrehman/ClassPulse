// Android App Links verification (#79): answers
// /.well-known/assetlinks.json (via next.config rewrite) with the statement
// list that lets Android verify this domain for the mobile app's /invite
// links. The SHA-256 certificate fingerprints come from EAS
// (`eas credentials -p android`) and are public identifiers, not secrets —
// served as NEXT_PUBLIC_ env so Vercel preview/production both work.
//
// Unset env → 404: verification stays off until the operator supplies the
// fingerprints (RELEASE_CHECKLIST one-time gate), which is the safe
// not-configured-yet state.

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PACKAGE_NAME = "com.shifaurrehman.classpulse";

export function GET() {
  const raw = process.env.NEXT_PUBLIC_APP_LINKS_ANDROID_FINGERPRINTS?.trim();
  if (!raw) {
    return NextResponse.json(
      { error: "App Links fingerprints not configured" },
      { status: 404 },
    );
  }
  const fingerprints = raw
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);
  if (fingerprints.length === 0 || fingerprints.some((f) => !/^[0-9A-Fa-f:]{40,}$/.test(f))) {
    return NextResponse.json(
      { error: "App Links fingerprints are malformed (expect colon-separated SHA-256, comma-delimited)" },
      { status: 500 },
    );
  }

  return NextResponse.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: PACKAGE_NAME,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ],
      // The verifier requires application/json (NextResponse default) and a
      // direct 200 — both satisfied.
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
