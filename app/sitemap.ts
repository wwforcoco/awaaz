import type { MetadataRoute } from "next";
import { buildSitemap } from "@/lib/seo";

/**
 * Dynamic sitemap — regenerated on every build.
 * Pulls from lib/keywords.ts (single source of truth for all cluster URLs).
 * Submit this to Google Search Console + Bing Webmaster Tools.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemap().map((entry) => ({
    url: entry.url,
    lastModified: new Date(entry.lastModified),
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));
}
