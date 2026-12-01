import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { CRAWLERS, PRIVATE_PATHS } from "@/config/crawlers";
import { absoluteUrl, siteIsGated } from "@/lib/seo";

/** Gated test deployments (SITE_PASSWORD set) disallow everything; otherwise public pages are open and the sitemap is linked. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  // SITE_PASSWORD is a runtime-only secret – read it per request, not once at build time.
  await connection();
  if (siteIsGated()) return { rules: { userAgent: "*", disallow: "/" } };
  // Each search and AI crawler by name (config/crawlers.ts – switchable one by one), then everyone else.
  return {
    rules: [
      ...CRAWLERS.map((c) => (c.allowed ? { userAgent: c.userAgent, allow: "/", disallow: [...PRIVATE_PATHS] } : { userAgent: c.userAgent, disallow: "/" })),
      { userAgent: "*", allow: "/", disallow: [...PRIVATE_PATHS] },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
