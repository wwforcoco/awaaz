import Link from "next/link";

export function Hero() {
  return (
    <section className="dark-section bg-ink-gradient relative overflow-hidden pattern-dots">
      {/* Subtle orange glow at top-right */}
      <div
        aria-hidden
        className="absolute -top-32 -right-32 h-96 w-96 rounded-full opacity-20 blur-3xl"
        style={{ background: "radial-gradient(circle, #D4875A 0%, transparent 70%)" }}
      />

      <div className="container-7xl relative py-20 lg:py-28">
        <div className="max-w-3xl">
          {/* Eyebrow */}
          <div className="flex flex-wrap items-center gap-2 mb-6">
            <span className="pill pill-dark">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent-3)]" />
              Built on Parakeet TDT · Whisper · MADLAD-400
            </span>
            <span className="pill pill-dark">MIT · Apache 2.0 · CC-BY-4.0</span>
          </div>

          {/* H1 — keyword-rich, intent-clear */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.05] tracking-tight">
            Serverless{" "}
            <span className="text-[var(--color-accent-3)]">transcription</span> &amp;{" "}
            <span className="text-[var(--color-accent-3)]">translation</span> API{" "}
            <br className="hidden lg:block" />
            <span className="text-xl sm:text-2xl lg:text-3xl font-semibold text-white/70 block mt-3">
              for Urdu, Hindi, Punjabi, Bengali, Sindhi, Pashto.
            </span>
          </h1>

          {/* Subhead — value prop with numbers */}
          <p className="mt-6 text-lg text-white/80 leading-relaxed max-w-2xl">
            Awaaz is a serverless speech-to-text and translation API built on the latest open-source models.
            <strong className="text-white font-semibold"> 1.8× cheaper than OpenAI Whisper API.</strong>{" "}
            Specialty in South-Asian languages underserved by every major provider — 350M+ speakers, no quality alternative until now.
          </p>

          {/* CTAs */}
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <Link href="/#get-started" className="btn btn-primary">
              Start free — $5 credit
              <span aria-hidden>→</span>
            </Link>
            <Link href="/docs/quickstart" className="btn btn-dark-ghost">
              Read the docs
            </Link>
          </div>

          {/* Trust row — model + price anchors */}
          <dl className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-6">
            {[
              { stat: "$0.20/hr", label: "English bulk transcription" },
              { stat: "$0.50/hr", label: "South-Asian premium" },
              { stat: "3,380", label: "Parakeet RTFx (50× faster)" },
              { stat: "$0 idle", label: "Serverless, scale-to-zero" },
            ].map((item) => (
              <div key={item.label}>
                <dt className="text-2xl font-bold text-white">{item.stat}</dt>
                <dd className="text-sm text-white/60 mt-1">{item.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Bottom fade to paper */}
      <div
        aria-hidden
        className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-b from-transparent to-[var(--color-paper)]"
      />
    </section>
  );
}
