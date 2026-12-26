# Awaaz — Serverless Transcription & Translation API

> SEO-first marketing site for **Awaaz**: a serverless ASR (speech-to-text) and translation API built on commercially-permissive open-source models, with a specialty in South-Asian languages (Urdu, Hindi, Punjabi, Bengali, Sindhi, Pashto).

[![Next.js 16](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind-4-38BDF8)](https://tailwindcss.com)
[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red)](#license)

## Why this exists

The English transcription API market is commoditized (OpenAI $0.006/min, AssemblyAI $0.0025/min). But **350M+ speakers of Urdu, Hindi, Punjabi, Bengali, Sindhi, and Pashto have no dedicated commercial provider** — published benchmarks show Whisper gets 30-67% word error rate on Urdu and no API company treats these languages as first-class. Awaaz is that provider, and this repo is the SEO engine that makes it discoverable.

## SEO architecture

The site is built as a **topic-cluster system**, not a blog:

```
                        ┌──────────────────────┐
                        │      Homepage         │  (brand + hub, 53 internal links)
                        └──────────┬───────────┘
           ┌───────────────┬───────┴──────┬───────────────┐
   ┌───────▼──────┐ ┌──────▼──────┐ ┌─────▼──────┐ ┌──────▼─────┐
   │ transcription│ │ translation │ │  speech-   │ │   tools    │
   │  -api PILLAR │ │  -api PILLAR│ │ text PILLAR│ │  PILLAR    │
   └───────┬──────┘ └──────┬──────┘ └─────┬──────┘ └──────┬─────┘
     14 clusters      8 clusters      8 clusters      5 clusters
   /transcribe/*    /translate/*    /speech-to-text/*  /tools/*
```

- **4 pillars** — broad keywords (`transcription API`, `translation API`, `speech to text`, `free tools`)
- **35 clusters** — long-tail pages (`urdu transcription`, `whisper api alternative`, `urdu to english translation`), each with intent/difficulty/volume/CPC metadata
- Every cluster links to 5 siblings + its pillar; every pillar cross-links. Link equity circulates, search traffic flows in.
- **47 URLs** in `sitemap.xml`, all with canonicals, priorities, and change frequencies.

### Structured data (JSON-LD)

Every page carries **4 schema blocks**, injected automatically:

| Schema | Where | Rich-result eligibility |
|---|---|---|
| `Organization` + `WebSite` (with SearchAction) | layout → all pages | Brand panel, sitelinks search box |
| `BreadcrumbList` | pillar + cluster pages | Breadcrumb trails in SERPs |
| `FAQPage` | home + cluster pages | FAQ dropdowns in SERPs |
| `ItemList` | pillar pages | List-style rich results |

### Generated images (file conventions)

No image assets are checked in — they're **generated at build time** by Next.js file conventions:

- `app/opengraph-image.tsx` → branded 1200×630 OG image for **every** route (social shares never break)
- `app/icon.tsx` → favicon (replaces the Next.js-logo default)
- `app/apple-icon.tsx` → iOS home-screen icon
- `public/icon.svg` → PWA manifest icon

### Zero-JavaScript rendering

Every component is a **React Server Component**. The FAQ uses native `<details>`, the mobile menu uses a `<details>` pattern — no `"use client"`, no hydration cost, no CLS. Core Web Vitals are green by construction.

## Project structure

```
app/
├── layout.tsx                  # Root: metadata + Organization/WebSite JSON-LD
├── page.tsx                    # Homepage (hero, pillars, products, languages, FAQ)
├── sitemap.ts                  # Dynamic sitemap (47 URLs)
├── robots.ts                   # Multi-bot rules (Googlebot/Bingbot/Yandex/Baidu/DuckDuckBot; blocks GPTBot from /api/)
├── manifest.ts                 # PWA manifest
├── icon.tsx                    # Generated favicon
├── apple-icon.tsx              # Generated Apple touch icon
├── opengraph-image.tsx         # Generated OG image (all routes)
├── transcription-api/page.tsx  # Pillar 1
├── translation-api/page.tsx    # Pillar 2
├── speech-to-text/page.tsx     # Pillar 3
├── tools/page.tsx              # Pillar 4
├── transcribe/[slug]/page.tsx  # 14 cluster pages (SSG via generateStaticParams)
├── translate/[slug]/page.tsx   # 8 cluster pages (SSG)
├── speech-to-text/[slug]/page.tsx # 8 cluster pages (SSG)
└── tools/[slug]/page.tsx       # 5 cluster pages (SSG)

components/   Header · Hero · PillarGrid · ProductGrid · LanguageGrid · FAQ · Footer · PillarPage · ClusterPage
lib/          site.ts (config) · keywords.ts (keyword DB) · seo.ts (metadata + JSON-LD + sitemap) · content.ts (per-cluster content generator) · routes.tsx (shared route factories)
```

## Quick start

```bash
bun install        # or: npm install
bun run dev        # dev server on :3000
bun run build      # full production build -> .open-next/ worker (all 47 routes pre-rendered)
bun start          # serve the production build
```

## Deployment

**Cloudflare Workers (current setup)** — deploys via the [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare). All 47 routes are pre-rendered; the worker serves them from Cloudflare's edge with zero cold starts.

- Config is checked in: `wrangler.jsonc` (worker `awaaz`) + `open-next.config.ts`
- `bun run build` runs `opennextjs-cloudflare build`, which builds the Next app (via the `build:next` script, wired through the documented `buildCommand` option) and emits the deployable worker into `.open-next/`
- Cloudflare Workers Builds: build command `bun run build`, deploy command `npx wrangler deploy` — wrangler detects the OpenNext project and delegates to `opennextjs-cloudflare deploy` (`bun run deploy` also works)
- Every push to `main` auto-deploys via Cloudflare Workers Builds

**Vercel also works** — import the repo, zero config.

**Point DNS** `awaazen.com` at the worker (Workers → awaaz → Settings → Domains & Routes → Add Custom Domain), then submit `https://awaazen.com/sitemap.xml` in [Google Search Console](https://search.google.com/search-console) and [Bing Webmaster Tools](https://www.bing.com/webmasters).

## Adding a new cluster page

1. Append a `Cluster` object to the relevant pillar in `lib/keywords.ts` (slug, keyword, intent, difficulty, monthlyVolume, cpc).
2. Done. The cluster page, its sitemap entry, its metadata, its FAQ, its internal links, and the pillar's ItemList schema are all generated automatically.

## Environment variables

None required for this site.

## License

Proprietary — © 2026 Awaaz. All rights reserved. See [LICENSE](./LICENSE).

The **models served by the Awaaz API** are open-source: NVIDIA Parakeet TDT 0.6B-v2 (CC-BY-4.0), OpenAI Whisper large-v3 (MIT), Google MADLAD-400 (Apache 2.0), faster-whisper (MIT). Model attribution is included in API responses and site footers per license requirements.
