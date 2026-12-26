import Link from "next/link";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { ProductGrid } from "@/components/ProductGrid";
import { PillarGrid } from "@/components/PillarGrid";
import { LanguageGrid } from "@/components/LanguageGrid";
import { FAQ } from "@/components/FAQ";
import { Footer } from "@/components/Footer";
import { sitemapStats } from "@/lib/seo";

export default function HomePage() {
  const stats = sitemapStats();

  return (
    <>
      <Header />
      <main className="flex-1">
        <Hero />
        <PillarGrid />
        <ProductGrid />
        <LanguageGrid />

        {/* CTA section */}
        <section id="get-started" className="dark-section bg-ink-gradient relative overflow-hidden pattern-dots">
          <div
            aria-hidden
            className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full opacity-20 blur-3xl"
            style={{ background: "radial-gradient(circle, #D4875A 0%, transparent 70%)" }}
          />
          <div className="container-7xl relative py-20 text-center">
            <h2 className="text-3xl sm:text-5xl font-bold text-white tracking-tight">
              Start with $5 free credit.
              <br />
              <span className="text-[var(--color-accent-3)]">No card required for the first 60 minutes.</span>
            </h2>
            <p className="mt-6 text-lg text-white/70 max-w-2xl mx-auto">
              One API key. Four products. 35+ language landing pages. Per-second billing.
              Ship your first transcription job in 7 minutes.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/contact" className="btn btn-primary">
                Get early access
                <span aria-hidden>→</span>
              </Link>
              <Link href="/transcription-api" className="btn btn-dark-ghost">
                Explore the API
              </Link>
            </div>
            <p className="mt-6 text-xs text-white/40">
              Indexed pages: {stats.total} · Pillars: {stats.pillars} · Cluster pages: {stats.clusters}
            </p>
          </div>
        </section>

        <FAQ />
      </main>
      <Footer />
    </>
  );
}
