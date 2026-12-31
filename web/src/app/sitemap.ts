import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://classpulse-web.vercel.app";

/** Public marketing + read-only demo surfaces only; everything under /s is
 * tenant-scoped and auth-gated (see robots.ts). */
export default function sitemap(): MetadataRoute.Sitemap {
  const routes: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
    { path: "", priority: 1, changeFrequency: "weekly" },
    { path: "/pricing", priority: 0.9, changeFrequency: "weekly" },
    { path: "/demo", priority: 0.9, changeFrequency: "weekly" },
    { path: "/demo/attendance", priority: 0.6, changeFrequency: "weekly" },
    { path: "/demo/students", priority: 0.6, changeFrequency: "weekly" },
    { path: "/demo/reports", priority: 0.6, changeFrequency: "weekly" },
    { path: "/install", priority: 0.5, changeFrequency: "monthly" },
    { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  ];
  return routes.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    priority: r.priority,
    changeFrequency: r.changeFrequency,
  }));
}
