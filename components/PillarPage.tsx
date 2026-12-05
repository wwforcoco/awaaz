import Link from "next/link";
import type { Pillar } from "@/lib/keywords";
import { clusterUrl, breadcrumbSchema, faqSchema, itemListSchema, jsonLd } from "@/lib/seo";
import { Header } from "./Header";
import { Footer } from "./Footer";

/**
 * PillarPage — renders a pillar landing page (broad keyword hub).
 * Lists all clusters under this pillar with heavy internal linking.
 */
export function PillarPage({ pillar }: { pillar: Pillar }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd([
          breadcrumbSchema([
            { name: "Home", url: "/" },
            { name: pillar.keyword, url: `/${pillar.slug}` },
          ]),
          // ItemList of all cluster pages — eligible for list-style rich results
          itemListSchema(
            pillar.clusters.map((c) => ({
              name: c.keyword,
              url: clusterUrl(c, pillar),
              description: c.title,
            }))
          ),
        ])}
      />
      <Header />
      <main className="flex-1">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="container-7xl pt-6 pb-2">
          <ol className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
            <li><Link href="/" className="hover:text-[var(--color-accent)]">Home</Link></li>
            <li aria-hidden>/</li>
            <li className="text-[var(--color-ink)] font-medium">{pillar.keyword}</li>
          </ol>
        </nav>

        {/* Hero */}
        <section className="dark-section bg-ink-gradient relative overflow-hidden pattern-dots">
          <div
            aria-hidden
            className="absolute -top-32 -right-32 h-96 w-96 rounded-full opacity-20 blur-3xl"
            style={{ background: "radial-gradient(circle, #D4875A 0%, transparent 70%)" }}
          />
          <div className="container-7xl relative py-16 lg:py-24">
            <div className="max-w-3xl">
              <span className="pill pill-dark mb-4">Pillar · {pillar.clusters.length} cluster pages</span>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight tracking-tight">
                {pillar.h1}
              </h1>
              <p className="mt-6 text-lg text-white/80 leading-relaxed">{pillar.description}</p>
              <div className="mt-8 flex gap-3">
                <Link href="/#get-started" className="btn btn-primary">Try it free</Link>
                <Link href="/docs/quickstart" className="btn btn-dark-ghost">Read the docs</Link>
              </div>
            </div>
          </div>
        </section>

        {/* Cluster grid */}
        <section className="container-7xl py-16">
          <h2 className="text-2xl sm:text-3xl font-bold mb-2">
            {pillar.clusters.length} pages in this cluster
          </h2>
          <p className="text-[var(--color-muted)] mb-8">
            Each page targets a specific long-tail keyword. Click through for pricing, benchmarks, and FAQs.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pillar.clusters.map((cluster) => (
              <Link
                key={cluster.slug}
                href={clusterUrl(cluster, pillar)}
                className="card group flex flex-col"
              >
                <div className="flex items-start justify-between mb-2">
                  <span className="pill" style={{
                    background: cluster.difficulty === "low" ? "rgba(27,125,70,0.12)" : "rgba(212,130,10,0.12)",
                    color: cluster.difficulty === "low" ? "#1B7D46" : "#92621D",
                    fontSize: 10,
                  }}>
                    {cluster.difficulty} difficulty
                  </span>
                  <span className="text-xs text-[var(--color-muted)] font-mono">
                    {cluster.monthlyVolume.toLocaleString()}/mo
                  </span>
                </div>
                <h3 className="text-base font-bold leading-tight mb-2 group-hover:text-[var(--color-accent)]">
                  {cluster.keyword}
                </h3>
                <p className="text-xs text-[var(--color-muted)] flex-1 mb-3 line-clamp-2">
                  {cluster.title.replace(/\s*\|.*$/, "")}
                </p>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--color-accent-2)]">{cluster.intent}</span>
                  <span className="text-[var(--color-muted)]">${cluster.cpc.toFixed(2)} CPC</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="bg-[var(--color-paper-2)] border-y border-[var(--color-line)]">
          <div className="container-7xl py-16 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold mb-4">Ready to ship?</h2>
            <p className="text-[var(--color-muted)] mb-6">$5 free credit. No card required for the first 60 minutes.</p>
            <Link href="/#get-started" className="btn btn-primary">
              Get API key
              <span aria-hidden>→</span>
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
