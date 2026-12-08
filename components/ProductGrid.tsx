/**
 * ProductGrid — the 4 Awaaz products (P1-P4).
 * Customer-facing only: no stack, no licenses, no internal margin data.
 */
const products = [
  {
    code: "P1",
    name: "English bulk transcription",
    price: "$0.20",
    unit: "per hour of audio",
    accuracy: "6.05% WER",
    speed: "RTFx 3,380",
    desc: "Cheapest production-grade English transcription API. 1.8× cheaper than OpenAI Whisper, 2.3× cheaper than Deepgram Nova-3.",
    href: "/transcribe/english",
    badge: "Most popular",
  },
  {
    code: "P2",
    name: "South-Asian premium",
    price: "$0.50",
    unit: "per hour of audio",
    accuracy: "~30-50% WER (Urdu)",
    speed: "RTFx 30",
    desc: "Urdu, Hindi, Punjabi, Bengali, Sindhi, Pashto. No direct competitor at scale. 30× cheaper than human transcription.",
    href: "/transcribe/urdu",
    badge: "Highest accuracy",
  },
  {
    code: "P3",
    name: "Speech → English translation",
    price: "$0.80",
    unit: "per hour of audio",
    accuracy: "ASR + MT combined",
    speed: "Pipeline",
    desc: "Urdu audio in, English text out. Built for international journalism, content localization, education. 450 language pairs.",
    href: "/translate/urdu-to-english",
    badge: "Premium",
  },
  {
    code: "P4",
    name: "Real-time streaming",
    price: "$0.50",
    unit: "per hour connected",
    accuracy: "~8% WER (EN)",
    speed: "WebSocket",
    desc: "Live captions, call-center QA, meeting transcription. WebSocket streaming, billed per minute connected.",
    href: "/speech-to-text/streaming-vs-batch",
    badge: "Coming Q1 2027",
  },
];

export function ProductGrid() {
  return (
    <section id="products-detail" className="bg-[var(--color-paper-2)] border-y border-[var(--color-line)]">
      <div className="container-7xl py-20">
        <div className="max-w-2xl mb-12">
          <span className="pill pill-accent mb-4">Four products</span>
          <h2 className="text-3xl sm:text-4xl font-bold">
            Priced to win English. Built to dominate South-Asian.
          </h2>
          <p className="mt-4 text-[var(--color-muted)]">
            Four products, one API key. Start with the one that fits your workload —
            switch between batch and streaming whenever you need to.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {products.map((p) => (
            <div key={p.code} className="card flex flex-col">
              <div className="flex items-start justify-between mb-3">
                <span className="text-xs font-mono text-[var(--color-muted)]">{p.code}</span>
                <span className="pill pill-accent">{p.badge}</span>
              </div>
              <h3 className="text-lg font-bold leading-tight mb-1">{p.name}</h3>
              <p className="text-sm text-[var(--color-ink-2)] mb-4 leading-relaxed flex-1">{p.desc}</p>

              <div className="mb-4">
                <div className="text-2xl font-bold text-[var(--color-accent)]">
                  {p.price}
                  <span className="text-xs font-normal text-[var(--color-muted)] ml-1">{p.unit}</span>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-y-1 text-xs mb-4 border-t border-[var(--color-line)] pt-3">
                <dt className="text-[var(--color-muted)]">Accuracy</dt>
                <dd className="font-medium text-right">{p.accuracy}</dd>
                <dt className="text-[var(--color-muted)]">Speed</dt>
                <dd className="font-medium text-right">{p.speed}</dd>
              </dl>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
