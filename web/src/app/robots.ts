import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://classpulse-web.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Auth'd workspaces carry tenant ids; /invite URLs carry one-time
        // tokens — neither should be crawled or indexed.
        disallow: ["/s/", "/schools", "/invite"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
