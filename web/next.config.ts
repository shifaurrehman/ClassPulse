import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  agentRules: false,
  transpilePackages: ["@classpulse/shared"],
  // App Links verification files (#79): served at the spec-mandated paths by
  // env-driven route handlers — fingerprints/team id come from EAS/Apple and
  // are public identifiers, not secrets. Internal rewrites (no external
  // redirect — the verifiers require a direct 200).
  async rewrites() {
    return [
      { source: "/.well-known/assetlinks.json", destination: "/api/app-links/android" },
      { source: "/.well-known/apple-app-site-association", destination: "/api/app-links/apple" },
    ];
  },
};

export default nextConfig;
