/**
 * Awaaz — SEO Utilities
 *
 * Helpers for building Next.js Metadata objects + JSON-LD structured data.
 * Used by layout.tsx, page.tsx, pillar/[slug]/page.tsx, etc.
 *
 * Why this matters:
 *   - JSON-LD is what Google uses for rich results (FAQ, HowTo, Software, Breadcrumbs)
 *   - Proper metadata improves CTR from SERPs (Open Graph, Twitter Cards)
 *   - Canonical URLs prevent duplicate-content penalties
 *   - hreflang tags tell Google which locale variant to show
 */
import type { Metadata } from "next";
import { site } from "./site";
import { pillars, allClusters, type Cluster, type Pillar } from "./keywords";
import { generateClusterContent } from "./content";

const BASE = site.url;

// ─────────────────────────────────────────────────────────────
// Build absolute URL (for canonical, sitemap, schema)
// ─────────────────────────────────────────────────────────────
export function absUrl(path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${BASE}${clean}`;
}

// ─────────────────────────────────────────────────────────────
// Extract the first sentence of a paragraph and cap at ~158 chars
// (meta descriptions get truncated by Google around 155-160 chars)
// ─────────────────────────────────────────────────────────────
function firstSentence(text: string, max = 158): string {
  const s = text.split(/(?<=[.!?])\s/)[0] ?? text;
  if (s.length <= max) return s;
  return s.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
}

// ─────────────────────────────────────────────────────────────
// Homepage metadata (rich, keyword-targeted, social-ready)
//
// Note: OG/Twitter images are NOT set here — Next.js file conventions
// (app/opengraph-image.tsx, app/icon.tsx, app/apple-icon.tsx) generate
// branded images at build time and inject the <meta> tags automatically.
// Setting images here would override the generated ones with broken URLs.
//
// Note: alternates.languages (hreflang) intentionally omitted until
// localized pages actually exist — hreflang tags pointing to 404s harm SEO.
// ─────────────────────────────────────────────────────────────
export function homeMetadata(): Metadata {
  return {
    metadataBase: new URL(BASE),
    title: {
      default: "Awaaz — Serverless Transcription & Translation API for Urdu, Hindi, Punjabi",
      template: "%s | Awaaz",
    },
    description: site.shortDescription,
    applicationName: site.name,
    generator: "Next.js 16",
    referrer: "origin-when-cross-origin",
    keywords: [...site.keywords],
    authors: [{ name: site.org.legalName, url: BASE }],
    creator: site.org.legalName,
    publisher: site.org.legalName,
    category: "Technology / API",
    alternates: {
      canonical: absUrl("/"),
    },
    openGraph: {
      type: "website",
      locale: site.locale,
      alternateLocale: ["ur_PK", "hi_IN", "pa_IN", "ar_SA", "es_ES", "fr_FR", "de_DE"],
      url: absUrl("/"),
      siteName: site.name,
      title: "Awaaz — Serverless Transcription & Translation API",
      description: site.description,
    },
    twitter: {
      card: "summary_large_image",
      site: "@awaazdev",
      creator: "@awaazdev",
      title: "Awaaz — Serverless Transcription & Translation API",
      description: site.description,
    },
    robots: {
      index: true,
      follow: true,
      nocache: false,
      googleBot: {
        index: true,
        follow: true,
        noimageindex: false,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    verification: site.verification.google
      ? { google: site.verification.google }
      : undefined,
    manifest: "/manifest.webmanifest",
  };
}

// ─────────────────────────────────────────────────────────────
// Pillar page metadata (OG/Twitter images come from file conventions)
// ─────────────────────────────────────────────────────────────
export function pillarMetadata(pillar: Pillar): Metadata {
  return {
    title: pillar.title,
    description: pillar.description,
    alternates: { canonical: absUrl(`/${pillar.slug}`) },
    openGraph: {
      type: "article",
      locale: site.locale,
      url: absUrl(`/${pillar.slug}`),
      siteName: site.name,
      title: pillar.title,
      description: pillar.description,
    },
    twitter: {
      card: "summary_large_image",
      title: pillar.title,
      description: pillar.description,
    },
  };
}

// ─────────────────────────────────────────────────────────────
// Cluster page metadata (the programmatic SEO engine output)
//
// Description: reuses the content generator — the first sentence of each
// cluster's intro is already keyword-rich and model/price-anchored, so it
// makes a natural meta description instead of a generic template string.
// ─────────────────────────────────────────────────────────────
export function clusterMetadata(cluster: Cluster, parentPillar: Pillar): Metadata {
  // URL structure: /transcribe/urdu, /translate/urdu-to-english, /speech-to-text/what-is-asr
  const urlPath = clusterUrl(cluster, parentPillar);
  const description = firstSentence(generateClusterContent(cluster, parentPillar).intro);
  return {
    title: cluster.title,
    description,
    alternates: { canonical: absUrl(urlPath) },
    openGraph: {
      type: "article",
      locale: site.locale,
      url: absUrl(urlPath),
      siteName: site.name,
      title: cluster.title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: cluster.title,
      description,
    },
  };
}

/**
 * Metadata for static pages (/pricing, /about, /contact, legal docs).
 * Mirrors clusterMetadata's shape: canonical + OG + Twitter, no images
 * (file conventions generate those).
 */
export function pageMetadata(opts: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const url = absUrl(opts.path);
  return {
    title: opts.title,
    description: opts.description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: site.locale,
      url,
      siteName: site.name,
      title: opts.title,
      description: opts.description,
    },
    twitter: {
      card: "summary_large_image",
      title: opts.title,
      description: opts.description,
    },
  };
}

// Cluster URL builder — used by sitemap, internal links, and cluster page itself
export function clusterUrl(cluster: Cluster, pillar: Pillar): string {
  // Pillar-specific URL prefix
  const prefix: Record<string, string> = {
    "transcription-api": "transcribe",
    "translation-api": "translate",
    "speech-to-text": "speech-to-text",
    tools: "tools",
  };
  const p = prefix[pillar.slug] || pillar.slug;
  return `/${p}/${cluster.slug}`;
}

// ─────────────────────────────────────────────────────────────
// JSON-LD Structured Data Builders
// ─────────────────────────────────────────────────────────────

// Organization + WebSite schema (sits in root layout, every page inherits)
export function organizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${BASE}/#organization`,
    name: site.org.legalName,
    url: BASE,
    logo: `${BASE}/logo.png`,
    foundingDate: site.org.foundingDate,
    founder: { "@type": "Place", name: site.org.founder },
    email: site.org.email,
    address: {
      "@type": "PostalAddress",
      addressCountry: site.org.country,
    },
    sameAs: Object.values(site.social),
    knowsAbout: [
      "Automatic Speech Recognition",
      "Neural Machine Translation",
      "Whisper (speech model)",
      "NVIDIA Parakeet TDT",
      "MADLAD-400",
      "Urdu language",
      "Hindi language",
    ],
  };
}

export function websiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${BASE}/#website`,
    url: BASE,
    name: site.name,
    description: site.description,
    publisher: { "@id": `${BASE}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${BASE}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

// BreadcrumbList schema (use on every non-homepage page)
export function breadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absUrl(item.url),
    })),
  };
}

// FAQPage schema (use on any page with FAQ content — rich results eligible)
export function faqSchema(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

// SoftwareApplication schema (reserved for the /pricing page — Step 5)
export function softwareSchema(opts: {
  name: string;
  description: string;
  category: string;
  price: number;
  priceCurrency?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: opts.name,
    description: opts.description,
    applicationCategory: opts.category,
    operatingSystem: "Any (web API)",
    offers: {
      "@type": "Offer",
      price: opts.price,
      priceCurrency: opts.priceCurrency || "USD",
    },
    // aggregateRating deliberately omitted: Google's structured-data policies
    // prohibit self-serving ratings the page doesn't genuinely collect.
  };
}

// ItemList schema — great for "list of X" content (drives rich results)
export function itemListSchema(items: { name: string; url: string; description?: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      url: absUrl(item.url),
      ...(item.description ? { description: item.description } : {}),
    })),
  };
}

// Inject JSON-LD into a page via <script type="application/ld+json">
export function jsonLd(data: object | object[]) {
  return {
    __html: JSON.stringify(Array.isArray(data) ? data : [data]),
  };
}

// ─────────────────────────────────────────────────────────────
// Sitemap URL list (used by app/sitemap.ts)
// ─────────────────────────────────────────────────────────────
export type SitemapEntry = {
  url: string;
  lastModified: string;
  changeFrequency: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority: number;
  alternates?: { hreflang: string; href: string }[];
};

export function buildSitemap(): SitemapEntry[] {
  // Regenerated on every build — reflects when content structure last changed.
  const today = new Date().toISOString();
  const entries: SitemapEntry[] = [];

  // Homepage — highest priority
  entries.push({
    url: absUrl("/"),
    lastModified: today,
    changeFrequency: "weekly",
    priority: 1.0,
  });

  // Pillar pages — high priority
  for (const pillar of pillars) {
    entries.push({
      url: absUrl(`/${pillar.slug}`),
      lastModified: today,
      changeFrequency: "weekly",
      priority: 0.9,
    });
  }

  // Cluster pages — medium priority, but they're the volume driver
  for (const pillar of pillars) {
    for (const cluster of pillar.clusters) {
      const path = clusterUrl(cluster, pillar);
      entries.push({
        url: absUrl(path),
        lastModified: today,
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  }

  // Static pages
  // Only list pages that actually exist — sitemap 404s become Search Console
  // errors. /docs and /blog are added back when those sections ship.
  for (const path of ["/pricing", "/about", "/contact", "/legal/terms", "/legal/privacy"]) {
    entries.push({
      url: absUrl(path),
      lastModified: today,
      changeFrequency: "monthly",
      priority: 0.5,
    });
  }

  return entries;
}

// Stats for marketing / "X pages indexed" badge
export function sitemapStats() {
  return {
    total: buildSitemap().length,
    pillars: pillars.length,
    clusters: allClusters.length,
  };
}
