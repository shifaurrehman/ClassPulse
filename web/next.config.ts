import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  agentRules: false,
  transpilePackages: ["@classpulse/shared"],
};

export default nextConfig;
