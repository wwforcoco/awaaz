/**
 * FAQ — homepage FAQ section with FAQPage JSON-LD structured data.
 * Google rich-result eligible. Customer-facing only: no stack, no licenses.
 */
import { faqSchema, jsonLd } from "@/lib/seo";

const faqs = [
  {
    q: "What is the cheapest transcription API in 2026?",
    a: "Awaaz English bulk transcription at $0.20 per hour of audio returns a 1-hour file in under 30 seconds. This is 1.8× cheaper than OpenAI Whisper API ($0.36/hr), 2.3× cheaper than Deepgram Nova-3 ($0.46/hr), and roughly 3× cheaper than AssemblyAI's per-minute rate. Per-second billing on serverless GPUs means the cost while idle is zero.",
  },
  {
    q: "Can Awaaz transcribe Urdu accurately?",
    a: "Urdu is a lower-resource language, so raw speech models struggle: published benchmarks (Sehar et al., CHiPSAL 2025) report 30-50% word error rates on conversational Urdu — far from production-ready. Awaaz ships a premium accuracy tier for Urdu with a post-processing pipeline (punctuation restoration, Urdu-English code-switch handling) and offers an optional human-review queue for high-value B2B work. Fine-tuning on Urdu corpora is on the month-4+ roadmap.",
  },
  {
    q: "Which languages does Awaaz support?",
    a: "Transcription covers 99 languages — Urdu, Hindi, Punjabi, Sindhi, Pashto and Bengali get dedicated production quality with our premium accuracy pipeline. Speech-to-English translation supports 450 source languages. English gets our fastest dedicated engine.",
  },
  {
    q: "What's the difference between batch transcription and real-time streaming?",
    a: "Batch transcription takes a complete audio file and returns the transcript when finished — typically under 30 seconds for a 1-hour file, including cold start. Real-time streaming transcribes audio as it arrives over a WebSocket, with median latency around 221ms after speech ends. Streaming costs more per hour ($0.50/hr connected vs $0.20/hr processed) because there is no idle time to scale away.",
  },
  {
    q: "Do you store my audio files?",
    a: "Audio is stored encrypted for 7 days by default, then automatically purged. The retention window exists so you can re-download transcripts and aligned segments without re-uploading. Enterprise customers can request zero-retention mode (processed in memory, never persisted).",
  },
  {
    q: "Can I use Awaaz for commercial projects?",
    a: "Yes. Commercial use is fully permitted — no research-only restrictions, no copyleft requirements, no non-commercial clauses anywhere in our stack. Any attribution obligations to underlying model authors are handled inside the API response metadata, so your product stays compliant automatically.",
  },
  {
    q: "How does Awaaz compare to running speech models myself?",
    a: "If you have a 24/7 GPU and DevOps capacity, self-hosting a large speech model costs roughly $300-800/month in rented A100 time, plus your time maintaining the stack. Awaaz charges $0.20-0.50 per hour of audio processed — at 200 hours/month of audio (a heavy podcast network), that's $40-100/month with zero infrastructure. You also get a managed API, dashboard, SDKs, marketplace integrations, and a South-Asian-tuned post-processing pipeline.",
  },
];

export function FAQ() {
  return (
    <section id="faq" className="bg-[var(--color-paper-2)] border-y border-[var(--color-line)]">
      <div className="container-7xl py-20">
        <div className="grid lg:grid-cols-[1fr_2fr] gap-12">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <span className="pill pill-accent mb-4">FAQ</span>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight">
              Everything you'd ask before picking a transcription API
            </h2>
            <p className="mt-4 text-[var(--color-muted)]">
              Honest answers, with the numbers to back them up.
            </p>
          </div>

          <div>
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={jsonLd(faqSchema(faqs))}
            />
            <dl className="divide-y divide-[var(--color-line)]">
              {faqs.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex items-start justify-between gap-4 cursor-pointer list-none">
                    <dt className="text-base font-semibold text-[var(--color-ink)] pr-4">
                      {f.q}
                    </dt>
                    <span
                      aria-hidden
                      className="text-[var(--color-accent)] text-xl font-light mt-[-4px] transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <dd className="mt-3 text-sm text-[var(--color-ink-2)] leading-relaxed">
                    {f.a}
                  </dd>
                </details>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
