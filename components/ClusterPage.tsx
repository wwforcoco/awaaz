import Link from "next/link";
import type { Cluster, Pillar } from "@/lib/keywords";
import { getRelatedClusters } from "@/lib/keywords";
import { generateClusterContent } from "@/lib/content";
import { clusterUrl, breadcrumbSchema, faqSchema, jsonLd } from "@/lib/seo";
import { Header } from "./Header";
import { Footer } from "./Footer";

/**
 * ClusterPage — renders a single cluster landing page.
 * Used by /transcribe/[slug], /translate/[slug], /speech-to-text/[slug], /tools/[slug].
 *
 * SEO features:
 *   - H1 from cluster title
 *   - BreadcrumbList JSON-LD (rich-result eligible)
 *   - FAQPage JSON-LD (rich-result eligible)
 *   - Internal links to 5 related clusters (link equity circulation)
 *   - Pillar parent link (upward link equity)
 */
export function ClusterPage({ cluster, pillar }: { cluster: Cluster; pillar: Pillar }) {
  const content = generateClusterContent(cluster, pillar);
  const related = getRelatedClusters(cluster, 5);
  const urlPath = clusterUrl(cluster, pillar);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd([
          breadcrumbSchema([
            { name: "Home", url: "/" },
            { name: pillar.keyword, url: `/${pillar.slug}` },
            { name: cluster.keyword, url: urlPath },
          ]),
          faqSchema(content.faqs),
        ])}
      />
      <Header />
      <main className="flex-1">
        {/* Breadcrumb (visible) */}
        <nav aria-label="Breadcrumb" className="container-7xl pt-6 pb-2">
          <ol className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
            <li><Link href="/" className="hover:text-[var(--color-accent)]">Home</Link></li>
            <li aria-hidden>/</li>
            <li><Link href={`/${pillar.slug}`} className="hover:text-[var(--color-accent)]">{pillar.keyword}</Link></li>
            <li aria-hidden>/</li>
            <li className="text-[var(--color-ink)] font-medium">{cluster.keyword}</li>
          </ol>
        </nav>

        {/* Hero / H1 section */}
        <section className="container-7xl py-12">
          <div className="max-w-3xl">
            <span className="pill pill-accent mb-4">{pillar.keyword}</span>
            <h1 className="text-4xl sm:text-5xl font-bold leading-tight tracking-tight">
              {content.h1}
            </h1>
            <p className="mt-6 text-lg text-[var(--color-ink-2)] leading-relaxed">
              {content.intro}
            </p>
            <div className="mt-8 flex gap-3">
              <Link href="/#get-started" className="btn btn-primary">
                Try it free — $5 credit
                <span aria-hidden>→</span>
              </Link>
              <Link href="/docs/quickstart" className="btn btn-ghost">
                Read the docs
              </Link>
            </div>
          </div>
        </section>

        {/* How it works */}
        {content.howItWorks.length > 0 && (
          <section className="bg-[var(--color-paper-2)] border-y border-[var(--color-line)]">
            <div className="container-7xl py-16">
              <h2 className="text-2xl sm:text-3xl font-bold mb-8">How it works</h2>
              <div className="grid gap-8 max-w-4xl">
                {content.howItWorks.map((section, i) => (
                  <div key={i}>
                    <h3 className="text-lg font-semibold mb-2">{section.heading}</h3>
                    <p className="text-[var(--color-ink-2)] leading-relaxed">{section.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Pricing + Benchmark side by side */}
        <section className="container-7xl py-16">
          <div className="grid md:grid-cols-2 gap-8">
            {content.pricing.length > 0 && (
              <div className="card">
                <h2 className="text-xl font-bold mb-4">Pricing</h2>
                <dl className="space-y-3">
                  {content.pricing.map((row) => (
                    <div key={row.label} className="flex items-baseline justify-between gap-4 border-b border-[var(--color-line)] pb-2">
                      <dt className="text-sm text-[var(--color-muted)]">{row.label}</dt>
                      <dd className="text-right">
                        <span className="font-bold text-[var(--color-accent)]">{row.value}</span>
                        {row.note && <span className="block text-xs text-[var(--color-muted)] mt-0.5">{row.note}</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {content.benchmark.length > 0 && (
              <div className="card">
                <h2 className="text-xl font-bold mb-4">Benchmark</h2>
                <dl className="space-y-3">
                  {content.benchmark.map((row) => (
                    <div key={row.metric} className="flex items-baseline justify-between gap-4 border-b border-[var(--color-line)] pb-2">
                      <dt className="text-sm text-[var(--color-muted)]">{row.metric}</dt>
                      <dd className="text-right font-medium text-sm">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </section>

        {/* Use cases */}
        {content.useCases.length > 0 && (
          <section className="bg-[var(--color-paper-2)] border-y border-[var(--color-line)]">
            <div className="container-7xl py-16">
              <h2 className="text-2xl sm:text-3xl font-bold mb-8">Use cases</h2>
              <ul className="grid sm:grid-cols-2 gap-3 max-w-4xl">
                {content.useCases.map((uc) => (
                  <li key={uc} className="flex gap-2 text-[var(--color-ink-2)]">
                    <span className="text-[var(--color-accent)] mt-1" aria-hidden>→</span>
                    <span>{uc}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* FAQ */}
        <section className="container-7xl py-16">
          <h2 className="text-2xl sm:text-3xl font-bold mb-8">Frequently asked questions</h2>
          <dl className="divide-y divide-[var(--color-line)] max-w-3xl">
            {content.faqs.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex items-start justify-between gap-4 cursor-pointer list-none">
                  <dt className="text-base font-semibold pr-4">{f.q}</dt>
                  <span aria-hidden className="text-[var(--color-accent)] text-xl font-light mt-[-4px] transition-transform group-open:rotate-45">+</span>
                </summary>
                <dd className="mt-3 text-sm text-[var(--color-ink-2)] leading-relaxed">{f.a}</dd>
              </details>
            ))}
          </dl>
        </section>

        {/* Related clusters — internal linking */}
        {related.length > 0 && (
          <section className="bg-[var(--color-ink)] text-white">
            <div className="container-7xl py-16">
              <h2 className="text-2xl font-bold mb-2 text-white">Related</h2>
              <p className="text-white/60 text-sm mb-8">Other pages in the {pillar.keyword} cluster.</p>
              <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {related.map((r) => (
                  <li key={r.slug}>
                    <Link
                      href={clusterUrl(r, pillar)}
                      className="block p-4 rounded-lg border border-white/10 hover:border-[var(--color-accent)] hover:bg-white/5 transition-colors"
                    >
                      <span className="text-sm font-medium text-white">{r.keyword}</span>
                      <span className="block text-xs text-white/50 mt-1">{r.title.replace(/\s*[|–—].*$/, "")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* CTA */}
        <section className="container-7xl py-16 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4">Ready to ship?</h2>
          <p className="text-[var(--color-muted)] mb-6">Start with $5 free credit. No card required for the first 60 minutes.</p>
          <Link href="/#get-started" className="btn btn-primary">
            Get API key
            <span aria-hidden>→</span>
          </Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
