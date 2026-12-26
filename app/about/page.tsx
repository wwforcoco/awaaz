import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "About Awaaz — Serverless Speech-to-Text & Translation API",
  description:
    "Awaaz was founded in 2026 to fix one problem: South Asian languages are an afterthought for every major speech API. Production-grade transcription for Urdu, Hindi, Punjabi and more — from $0.20/hr.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="container-7xl py-16">
          <div className="max-w-3xl">
            <span className="pill pill-accent mb-4">About</span>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)] text-pretty">
              &ldquo;Awaaz&rdquo; means voice — in Urdu, in Hindi, in Punjabi.
            </h1>
            <div className="mt-8 space-y-5 text-[15px] leading-relaxed text-[var(--color-ink-2)]">
              <p>
                We are building the transcription and translation API we could not buy: one that
                treats Urdu, Hindi, Punjabi, Sindhi, Pashto and Bengali as first-class languages
                instead of an afterthought. More than 350 million people speak these languages, yet
                mainstream ASR providers offer them thin coverage and weak accuracy — published
                benchmarks put conversational Urdu word error rates at 30-50% for standard
                baselines, far from production-ready.
              </p>
              <p>
                Awaaz was founded {site.org.foundingDate} to close that gap: a serverless API with
                per-second billing, honest per-language benchmarks, and pricing that makes
                switching from incumbent providers a rounding error rather than a line item.
              </p>
            </div>
          </div>

          {/* Principles */}
          <div className="mt-14 grid gap-8 md:grid-cols-3">
            <div className="rounded-2xl border border-[var(--color-line)] p-6">
              <h3 className="font-bold text-[var(--color-ink)]">Transparent pricing</h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-2)]">
                English batch at $0.20/audio-hour is 1.8x cheaper than OpenAI&apos;s Whisper API,
                and we publish the math. Per-second billing, $5 free credit, no seat licenses.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--color-line)] p-6">
              <h3 className="font-bold text-[var(--color-ink)]">Honest about accuracy</h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-2)]">
                We publish WER and RTFx numbers per language instead of marketing slogans, and we
                say plainly where accuracy still has room to improve — conversational,
                code-switched audio above all.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--color-line)] p-6">
              <h3 className="font-bold text-[var(--color-ink)]">No audio lock-in</h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-2)]">
                Transcripts stay available for re-download for 7 days, then are automatically
                purged. Zero-retention mode is available for enterprise privacy requirements.
              </p>
            </div>
          </div>

          {/* CTA */}
          <div className="mt-14 flex flex-col gap-3 sm:flex-row">
            <Link href="/pricing" className="btn btn-primary">
              See pricing
              <span aria-hidden>→</span>
            </Link>
            <Link href="/contact" className="btn btn-ghost">
              Talk to us
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
