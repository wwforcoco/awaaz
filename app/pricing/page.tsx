import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { pageMetadata, softwareSchema, jsonLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Pricing — Transcription & Translation API from $0.20/hour",
  description:
    "Per-second billing, scale-to-zero pricing: English batch transcription $0.20/hr, South Asian premium transcription $0.50/hr, speech-to-English translation $0.80/hr, real-time streaming $0.50/hr. 1.8x cheaper than OpenAI Whisper API.",
  path: "/pricing",
});

/**
 * The four product lines and their published hourly rates. Sources for the
 * competitor list prices: OpenAI audio transcription page ($0.006/min) and
 * Deepgram's pay-as-you-go pricing page (Nova-3), both as of Dec 2026.
 */
const products = [
  {
    id: "P1",
    name: "Batch transcription — English",
    price: 0.2,
    priceLabel: "$0.20 / audio hour",
    perMinute: "≈ $0.003 / minute",
    model: "NVIDIA Parakeet TDT 0.6B-v2",
    license: "CC-BY-4.0",
    blurb:
      "The fastest option for podcasts, interviews, lecture archives and call-center exports. RTFx 3,380 — a 1-hour file returns in under 30 seconds including cold start. Punctuation and paragraphing included.",
    accent: false,
  },
  {
    id: "P2",
    name: "Batch transcription — South Asian premium",
    price: 0.5,
    priceLabel: "$0.50 / audio hour",
    perMinute: "≈ $0.008 / minute",
    model: "OpenAI Whisper large-v3 + post-processing",
    license: "MIT",
    blurb:
      "For Urdu, Hindi, Punjabi, Sindhi, Pashto and Bengali audio. Adds our post-processing pipeline: punctuation restoration, numerals normalization, and Urdu-English code-switch handling that raw Whisper output lacks.",
    accent: true,
  },
  {
    id: "P3",
    name: "Speech-to-English translation",
    price: 0.8,
    priceLabel: "$0.80 / audio hour",
    perMinute: "≈ $0.013 / minute",
    model: "Google MADLAD-400 7B",
    license: "Apache 2.0",
    blurb:
      "Audio in (any of our supported languages), English text out — no intermediate transcript step required. Built for newsrooms, research teams and content localization pipelines.",
    accent: false,
  },
  {
    id: "P4",
    name: "Real-time streaming",
    price: 0.5,
    priceLabel: "$0.50 / connected hour",
    perMinute: "billed while connected",
    model: "Streaming ASR over WebSocket",
    license: "permissive-licensed stack",
    blurb:
      "Transcribes as you speak, with median latency around 221 ms after speech ends. For live captioning, agents and voice bots. Costs more than batch because the GPU cannot scale to zero between utterances.",
    accent: false,
  },
];

const comparisons = [
  { provider: "Awaaz — English batch", price: "$0.20 / hr", note: "Parakeet TDT 0.6B-v2, RTFx 3,380" },
  { provider: "Awaaz — South Asian premium", price: "$0.50 / hr", note: "Whisper large-v3 + post-processing" },
  { provider: "Awaaz — streaming", price: "$0.50 / hr", note: "~221 ms median latency" },
  { provider: "OpenAI Whisper API", price: "$0.36 / hr", note: "$0.006 / minute, published list price" },
  { provider: "Deepgram Nova-3", price: "$0.46 / hr", note: "pay-as-you-go stream/batch rate" },
];

export default function PricingPage() {
  return (
    <>
      <Header />
      <main className="flex-1">
        {/* Product cards */}
        <section className="container-7xl py-16">
          <span className="pill pill-accent mb-4">Pricing</span>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--color-ink)] text-pretty">
            Pay for audio seconds, not idle GPUs.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-[var(--color-muted)] leading-relaxed">
            Every product line bills per second of audio with scale-to-zero infrastructure.
            Start with $5 free credit — no card required for the first 60 minutes.
          </p>

          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={jsonLd(
              products.map((p) =>
                softwareSchema({
                  name: `Awaaz ${p.name}`,
                  description: p.blurb,
                  category: "DeveloperApplication",
                  price: p.price,
                })
              )
            )}
          />

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {products.map((p) => (
              <div
                key={p.id}
                className={
                  "rounded-2xl border p-6 " +
                  (p.accent
                    ? "border-[var(--color-accent)] bg-[var(--color-paper-2)] shadow-sm"
                    : "border-[var(--color-line)]")
                }
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-lg font-bold text-[var(--color-ink)]">{p.name}</h2>
                  <span className="pill pill-accent">{p.id}</span>
                </div>
                <p className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-ink)]">
                  {p.priceLabel}
                </p>
                <p className="mt-1 text-xs text-[var(--color-muted)]">{p.perMinute}</p>
                <p className="mt-4 text-sm leading-relaxed text-[var(--color-ink-2)]">{p.blurb}</p>
                <p className="mt-4 text-xs text-[var(--color-muted)]">
                  Model: {p.model} · License: {p.license}
                </p>
              </div>
            ))}
          </div>

          {/* How billing works */}
          <div className="mt-14 grid gap-8 lg:grid-cols-[1fr_2fr]">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
                How billing works
              </h2>
              <p className="mt-4 text-[var(--color-muted)] leading-relaxed">
                Simple rules, no seat licenses, no minimum commitments.
              </p>
            </div>
            <ul className="space-y-4 text-[15px] leading-relaxed text-[var(--color-ink-2)]">
              <li>
                <strong className="text-[var(--color-ink)]">Per-second audio billing.</strong> A
                17-minute file bills as 17 minutes, not as a rounded-up hour. Audio hours are
                measured on the input audio, not wall-clock GPU time.
              </li>
              <li>
                <strong className="text-[var(--color-ink)]">Scale to zero.</strong> Batch jobs run
                on serverless GPUs (RunPod) that spin up on demand. When nothing is processing, you
                pay nothing — idle cost is $0.
              </li>
              <li>
                <strong className="text-[var(--color-ink)]">$5 free credit.</strong> Covers your
                first 60 minutes of batch audio. No credit card required to try the API.
              </li>
              <li>
                <strong className="text-[var(--color-ink)]">7-day output storage.</strong>{" "}
                Transcripts and aligned segments are kept on Cloudflare R2 for 7 days so you can
                re-download them; enterprise plans can request zero-retention mode.
              </li>
            </ul>
          </div>

          {/* Comparison */}
          <div className="mt-14">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
              How $0.20/hour compares
            </h2>
            <p className="mt-3 max-w-2xl text-[var(--color-muted)] leading-relaxed">
              Published list prices as of December 2026, normalized to one hour of audio. Awaaz
              English batch is 1.8x cheaper than the OpenAI Whisper API.
            </p>
            <div className="mt-6 overflow-x-auto rounded-2xl border border-[var(--color-line)]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-line)] bg-[var(--color-paper-2)] text-left">
                    <th className="px-5 py-3 font-semibold text-[var(--color-ink)]">Provider / product</th>
                    <th className="px-5 py-3 font-semibold text-[var(--color-ink)]">Price per audio hour</th>
                    <th className="px-5 py-3 font-semibold text-[var(--color-ink)]">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-line)]">
                  {comparisons.map((c, i) => (
                    <tr
                      key={c.provider}
                      className={i < 3 ? "font-medium text-[var(--color-ink)]" : "text-[var(--color-muted)]"}
                    >
                      <td className="px-5 py-3">{c.provider}</td>
                      <td className="px-5 py-3 whitespace-nowrap">{c.price}</td>
                      <td className="px-5 py-3">{c.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Availability CTA */}
          <section className="dark-section bg-ink-gradient pattern-dots relative mt-14 overflow-hidden rounded-3xl">
            <div className="container-7xl relative py-12 text-center">
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                API access is rolling out now.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-white/70">
                The models above are deployed and benchmarked; accounts are opening in waves.
                Tell us about your workload and we will prioritize your integration.
              </p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="/contact" className="btn btn-primary">
                  Request early access
                  <span aria-hidden>→</span>
                </Link>
                <Link href="/transcription-api" className="btn btn-dark-ghost">
                  Read how the API works
                </Link>
              </div>
            </div>
          </section>
        </section>
      </main>
      <Footer />
    </>
  );
}
