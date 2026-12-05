/**
 * FAQ — homepage FAQ section with FAQPage JSON-LD structured data.
 * Google rich-result eligible.
 */
import { faqSchema, jsonLd } from "@/lib/seo";

const faqs = [
  {
    q: "What is the cheapest transcription API in 2026?",
    a: "Awaaz English bulk transcription at $0.20 per hour of audio, powered by NVIDIA Parakeet TDT 0.6B-v2 (RTFx 3,380). This is 1.8× cheaper than OpenAI Whisper API ($0.36/hr), 2.3× cheaper than Deepgram Nova-3 ($0.46/hr), and roughly 3× cheaper than AssemblyAI's per-minute rate. The model runs on RunPod Serverless with per-second billing, so the cost while idle is zero.",
  },
  {
    q: "Can Whisper transcribe Urdu accurately?",
    a: "Whisper large-v3 is the strongest open-source multilingual baseline, but published benchmarks (Sehar et al., CHiPSAL 2025) report a 33.68% word error rate on Urdu for Whisper-Small and 30-50% for large-v3 on conversational audio — far from production-ready. Awaaz ships Whisper large-v3 for Urdu with a post-processing pipeline (punctuation restoration, Urdu-English code-switch handling) and offers an optional human-review queue for high-value B2B work. Fine-tuning on Urdu corpora is on the month-4+ roadmap.",
  },
  {
    q: "Is the Awaaz API open-source?",
    a: "The API is proprietary, but every model it runs is open-source under a commercially-permissive license: NVIDIA Parakeet TDT 0.6B-v2 (CC-BY-4.0), Whisper large-v3 (MIT), MADLAD-400 7B (Apache 2.0), faster-whisper (MIT). We deliberately excluded NLLB-200 (CC-BY-NC, non-commercial), SeamlessM4T (ambiguous commercial terms), and Aya Expanse (restrictive clauses). Attribution to model authors is included in every API response.",
  },
  {
    q: "What's the difference between batch transcription and real-time streaming?",
    a: "Batch transcription (P1, P2, P3) takes a complete audio file and returns the transcript when finished — typically under 30 seconds for a 1-hour file, including cold start. Real-time streaming (P4) transcribes audio as it arrives over a WebSocket, with median latency around 221ms after speech ends. Streaming costs more per hour ($0.50/hr connected vs $0.20/hr processed) because the GPU cannot scale-to-zero between utterances.",
  },
  {
    q: "Do you store my audio files?",
    a: "Audio is stored on Cloudflare R2 for 7 days by default, then automatically purged. The retention window exists so you can re-download transcripts and aligned segments without re-uploading. Enterprise customers can request zero-retention mode (process in-memory, never persist). All storage is on R2 in your region of choice; egress is free.",
  },
  {
    q: "Can I use Awaaz for commercial projects?",
    a: "Yes. Every model we serve is licensed for commercial use. The MIT, Apache 2.0, and CC-BY-4.0 licenses all permit commercial deployment, modification, and redistribution. CC-BY-4.0 requires attribution to the model author, which Awaaz includes in API response metadata and on the website footer. No GPL, no non-commercial clauses, no research-only restrictions.",
  },
  {
    q: "How does Awaaz compare to running Whisper myself on a GPU?",
    a: "If you have a 24/7 GPU and DevOps capacity, self-hosting Whisper large-v3 costs roughly $300-800/month in rented A100 time, plus your time maintaining the stack. Awaaz charges $0.20-0.50 per hour of audio processed — at 200 hours/month of audio (a heavy podcast network), that's $40-100/month with zero infrastructure. You also get a managed API, dashboard, SDKs, marketplace integrations, and a South-Asian-tuned post-processing pipeline.",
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
              Honest answers, with the numbers and license citations to back them up.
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
