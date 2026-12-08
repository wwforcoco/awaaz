import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "About Awaaz — Open-Source Speech AI for South Asian Languages",
  description:
    "Awaaz is built in Karachi on fully commercial-licensed open-source models (Parakeet, Whisper, MADLAD-400) to fix a real problem: Urdu, Hindi, Punjabi and 5+ more languages underserved by mainstream ASR.",
  path: "/about",
});

const servedModels = [
  { model: "NVIDIA Parakeet TDT 0.6B-v2", license: "CC-BY-4.0", role: "English batch transcription (RTFx 3,380)" },
  { model: "NVIDIA Canary-1B-v2", license: "CC-BY-4.0", role: "English batch, accuracy tier" },
  { model: "OpenAI Whisper large-v3", license: "MIT", role: "South Asian language transcription" },
  { model: "Google MADLAD-400 7B", license: "Apache 2.0", role: "Speech-to-English translation" },
  { model: "faster-whisper", license: "MIT", role: "Serving runtime (CTranslate2)" },
];

const rejectedModels = [
  { model: "NLLB-200", why: "CC-BY-NC — non-commercial license" },
  { model: "Meta SeamlessM4T", why: "ambiguous commercial terms" },
  { model: "Cohere Aya Expanse", why: "restrictive license clauses" },
];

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
                benchmarks put conversational Urdu word error rates at 30-50% for open-source
                baselines, far from production-ready.
              </p>
              <p>
                Awaaz is built in Karachi, Pakistan — founded {site.org.foundingDate} — and runs on
                two pieces of infrastructure we deliberately chose: serverless GPUs on RunPod that
                scale to zero, and Cloudflare&apos;s edge network in front of everything. That
                combination is what lets us bill per second of audio instead of charging for idle
                time.
              </p>
            </div>
          </div>

          {/* Open-source policy */}
          <div className="mt-14 grid gap-8 lg:grid-cols-[1fr_2fr]">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
                Open-source only, commercially licensed
              </h2>
              <p className="mt-4 text-[var(--color-muted)] leading-relaxed">
                Every model we serve ships under a license that permits commercial use. You can
                audit exactly what runs on your audio — and if you ever want to leave, the models
                are all publicly downloadable.
              </p>
            </div>
            <div>
              <div className="overflow-x-auto rounded-2xl border border-[var(--color-line)]">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-line)] bg-[var(--color-paper-2)] text-left">
                      <th className="px-5 py-3 font-semibold text-[var(--color-ink)]">Model</th>
                      <th className="px-5 py-3 font-semibold text-[var(--color-ink)]">License</th>
                      <th className="px-5 py-3 font-semibold text-[var(--color-ink)]">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-line)] text-[var(--color-ink-2)]">
                    {servedModels.map((m) => (
                      <tr key={m.model}>
                        <td className="px-5 py-3 font-medium text-[var(--color-ink)]">{m.model}</td>
                        <td className="px-5 py-3 whitespace-nowrap">{m.license}</td>
                        <td className="px-5 py-3">{m.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-5 text-sm text-[var(--color-muted)] leading-relaxed">
                We evaluated and rejected stronger-known models on principle:{" "}
                {rejectedModels.map((r, i) => (
                  <span key={r.model}>
                    {i > 0 && "; "}
                    <strong className="text-[var(--color-ink)]">{r.model}</strong> ({r.why})
                  </span>
                ))}
                . No GPL, no research-only weights, no non-commercial clauses anywhere in the stack.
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
                say plainly where Whisper still struggles (conversational, code-switched audio).
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--color-line)] p-6">
              <h3 className="font-bold text-[var(--color-ink)]">No audio lock-in</h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-2)]">
                Transcripts stay on Cloudflare R2 for 7 days for re-download, then are purged.
                Zero-retention mode is available for enterprise privacy requirements.
              </p>
            </div>
          </div>

          {/* CTA */}
          <div className="mt-14 flex flex-col gap-3 sm:flex-row">
            <Link href="/pricing" className="btn btn-primary">
              See pricing
              <span aria-hidden>→</span>
            </Link>
            <a href={site.social.github} className="btn btn-ghost" rel="noopener noreferrer" target="_blank">
              Star the repo on GitHub
            </a>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
