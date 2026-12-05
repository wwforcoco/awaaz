/**
 * Awaaz — Content Generator
 *
 * Generates unique, SEO-optimized content for each cluster page.
 * Driven by the cluster metadata in lib/keywords.ts.
 *
 * The content is templated but varies by:
 *   - Pillar type (transcription / translation / speech-to-text / tools)
 *   - Language (for transcription/translation clusters)
 *   - Keyword specifics
 *
 * Each cluster page gets: intro, how-it-works, pricing, benchmark, use cases, FAQ, related links.
 */
import type { Cluster, Pillar } from "./keywords";

// ─────────────────────────────────────────────────────────────
// Type for generated content
// ─────────────────────────────────────────────────────────────
export type ClusterContent = {
  h1: string;
  intro: string;
  howItWorks: { heading: string; body: string }[];
  pricing: { label: string; value: string; note?: string }[];
  benchmark: { metric: string; value: string }[];
  useCases: string[];
  faqs: { q: string; a: string }[];
};

// ─────────────────────────────────────────────────────────────
// Language metadata (for transcription/translation clusters)
// ─────────────────────────────────────────────────────────────
const LANG_META: Record<string, { name: string; nativeName: string; speakers: string; region: string; script: string; whisperWer: string; code: string }> = {
  urdu:    { name: "Urdu",    nativeName: "اردو",   speakers: "230M",  region: "Pakistan · India",                script: "Nastaliq (right-to-left)", whisperWer: "~30-50%", code: "ur" },
  hindi:   { name: "Hindi",   nativeName: "हिन्दी",  speakers: "615M",  region: "India",                            script: "Devanagari",                whisperWer: "~25-40%", code: "hi" },
  punjabi: { name: "Punjabi", nativeName: "ਪੰਜਾਬੀ / پنجابی", speakers: "150M", region: "India · Pakistan",         script: "Gurmukhi + Shahmukhi",      whisperWer: "~30-45%", code: "pa" },
  bengali: { name: "Bengali", nativeName: "বাংলা",   speakers: "265M",  region: "Bangladesh · India",              script: "Bengali-Assamese",          whisperWer: "~25-40%", code: "bn" },
  sindhi:  { name: "Sindhi",  nativeName: "سنڌي / सिन्धी", speakers: "32M", region: "Pakistan",                      script: "Perso-Arabic + Devanagari", whisperWer: "~40-55%", code: "sd" },
  pashto:  { name: "Pashto",  nativeName: "پښتو",    speakers: "60M",   region: "Afghanistan · Pakistan",          script: "Perso-Arabic (RTL)",        whisperWer: "~35-50%", code: "ps" },
  arabic:  { name: "Arabic",  nativeName: "العربية", speakers: "420M",  region: "MENA",                             script: "Arabic (RTL)",              whisperWer: "~15-25%", code: "ar" },
  spanish: { name: "Spanish", nativeName: "Español", speakers: "560M",  region: "LATAM · Spain",                    script: "Latin",                     whisperWer: "~10-15%", code: "es" },
  english: { name: "English", nativeName: "English", speakers: "1.5B",  region: "Global",                           script: "Latin",                     whisperWer: "~8%",     code: "en" },
  french:  { name: "French",  nativeName: "Français",speakers: "320M",  region: "France · Africa · Canada",         script: "Latin",                     whisperWer: "~12-18%", code: "fr" },
  german:  { name: "German",  nativeName: "Deutsch", speakers: "130M",  region: "DACH",                             script: "Latin",                     whisperWer: "~10-15%", code: "de" },
  portuguese: { name: "Portuguese", nativeName: "Português", speakers: "260M", region: "Brazil · Portugal",        script: "Latin",                     whisperWer: "~12-18%", code: "pt" },
};

function langMeta(slug: string) {
  return LANG_META[slug] || { name: slug, nativeName: slug, speakers: "—", region: "—", script: "—", whisperWer: "—", code: slug };
}

// ─────────────────────────────────────────────────────────────
// Main content generator
// ─────────────────────────────────────────────────────────────
export function generateClusterContent(cluster: Cluster, pillar: Pillar): ClusterContent {
  // Dispatch based on pillar type
  if (pillar.slug === "transcription-api") return transcriptionContent(cluster, pillar);
  if (pillar.slug === "translation-api")   return translationContent(cluster, pillar);
  if (pillar.slug === "speech-to-text")    return speechToTextContent(cluster, pillar);
  if (pillar.slug === "tools")             return toolsContent(cluster, pillar);
  return genericContent(cluster, pillar);
}

// ─────────────────────────────────────────────────────────────
// Transcription cluster content (e.g., /transcribe/urdu)
// ─────────────────────────────────────────────────────────────
function transcriptionContent(cluster: Cluster, _pillar: Pillar): ClusterContent {
  const lang = langMeta(cluster.slug);
  const isEnglish = cluster.slug === "english";
  const model = isEnglish ? "NVIDIA Parakeet TDT 0.6B-v2" : "OpenAI Whisper large-v3";
  const license = isEnglish ? "CC-BY-4.0" : "MIT";
  const price = isEnglish ? "$0.20" : "$0.50";
  const accuracy = isEnglish ? "6.05% WER" : lang.whisperWer + " WER";
  const speed = isEnglish ? "RTFx 3,380" : "RTFx 30";
  const gpu = isEnglish ? "RTX 4090 (24 GB)" : "A100 PCIe (80 GB)";

  return {
    h1: cluster.title.replace(/\s*[|–—].*$/, ""),
    intro: `${lang.name} transcription API powered by ${model} (${license}). ${lang.nativeName} audio in, text out — ${lang.script} output supported. Priced at ${price} per hour of audio, ${isEnglish ? "1.8× cheaper than OpenAI Whisper API" : "with no direct commercial competitor at scale"}. ${lang.name} is spoken by ${lang.speakers} people across ${lang.region}, yet most major transcription APIs optimize only for English and major European languages. Awaaz treats ${lang.name} as a first-class language.`,
    howItWorks: [
      {
        heading: "1. Upload your audio",
        body: `POST your ${lang.name} audio file (MP3, WAV, M4A, FLAC, or OGG; up to 5 GB) to the Awaaz API. Files are stored on Cloudflare R2 with free egress and auto-purged after 7 days. No persistent retention unless you opt in.`,
      },
      {
        heading: `2. ${model} runs on serverless GPU`,
        body: `The audio is streamed to a RunPod Serverless endpoint running ${model} on an ${gpu}. ${isEnglish ? `Parakeet TDT 0.6B-v2 processes at RTFx 3,380 — meaning 1 hour of audio finishes in 1.07 seconds of GPU time.` : `Whisper large-v3 covers 99 languages including ${lang.name} and runs at RTFx 30 on an A100 — 1 hour of audio processes in ~120 seconds.`} Per-second billing means you pay only for the GPU time actually used; the cost while idle is zero.`,
      },
      {
        heading: "3. Receive the transcript",
        body: `The transcript returns as JSON with timestamps, word-level confidence scores, and language detection. Output is in ${lang.script}${isEnglish ? "" : ` with optional transliteration to Latin script`}. For multi-speaker audio, diarization is available on request. End-to-end latency: under 30 seconds for a 1-hour file including cold start.`,
      },
    ],
    pricing: [
      { label: "Price per hour of audio", value: price, note: isEnglish ? "Cheapest in market" : "No direct competitor" },
      { label: "GPU cost per hour audio", value: isEnglish ? "$0.001" : "$0.071", note: "RunPod Serverless, per-second" },
      { label: "Gross margin", value: isEnglish ? "89.6%" : "84.0%", note: "After COGS" },
      { label: "Minimum charge", value: "$0.0057", note: "1-second serverless minimum" },
      { label: "Free tier", value: "60 min/mo", note: "No card required" },
    ],
    benchmark: [
      { metric: "Model", value: model },
      { metric: "License", value: license },
      { metric: `${lang.name} WER`, value: accuracy },
      { metric: "Real-time factor", value: speed },
      { metric: "GPU", value: gpu },
      { metric: "Languages", value: isEnglish ? "English only" : "99 (Whisper large-v3)" },
    ],
    useCases: [
      `${lang.name} podcast transcription — show notes, chapters, accessibility subtitles for ${lang.region}`,
      `Journalism — ${lang.name} news clips transcribed for international distribution and archive search`,
      `Call center QA — ${lang.name} customer calls transcribed for compliance, training, and sentiment analysis`,
      `Education — ${lang.name} lectures and seminars transcribed for student accessibility and search`,
      `Religious content — ${lang.name} sermons and recitations transcribed and translated for diaspora audiences`,
      `Legal and medical — ${lang.name} dictation and consultation transcription with optional human review`,
    ],
    faqs: [
      {
        q: `How accurate is ${lang.name} transcription?`,
        a: `${model} achieves ${accuracy} word error rate on ${lang.name} conversational audio. ${isEnglish ? "This is the published benchmark from the Hugging Face Open ASR Leaderboard (May 2025)." : `This is an estimate based on published benchmarks; Whisper large-v3 is the strongest open multilingual model but ${lang.name} is a low-resource language with limited training data. Awaaz adds a post-processing pipeline (punctuation restoration, code-switch handling) that improves effective accuracy.`} For production-grade accuracy on critical content, an optional human-review queue is available.`,
      },
      {
        q: `How much does ${lang.name} transcription cost?`,
        a: `${price} per hour of audio processed. There is no minimum commitment, no monthly fee, and no charge for failed requests. The first 60 minutes per month are free. At 100 hours of ${lang.name} audio per month, you would pay ${isEnglish ? "$20" : "$50"} — versus ${isEnglish ? "$36" : "$36"} for OpenAI Whisper API (which is weaker on " + lang.name + " and has no South-Asian specialty).`,
      },
      {
        q: `Is ${lang.name} transcription done by AI or by humans?`,
        a: `AI — specifically ${model} (${license}). The model runs on serverless GPUs (RunPod RTX 4090 or A100 80GB) with per-second billing. Human review is available as an optional add-on for high-value B2B workflows (legal, medical, broadcast) at $0.50-$2.00 per minute depending on turnaround time.`,
      },
      {
        q: `Can I use ${lang.name} transcription for commercial projects?`,
        a: `Yes. The ${license} license permits commercial use, modification, and redistribution. ${license === "CC-BY-4.0" ? "CC-BY-4.0 requires attribution to the model author (NVIDIA), which Awaaz includes in API response metadata." : "MIT imposes no restrictions."} No GPL copyleft, no non-commercial clauses, no research-only limits.`,
      },
      {
        q: `What audio formats are supported?`,
        a: `MP3, WAV, M4A, FLAC, OGG, and WebM. Maximum file size is 5 GB. Sample rate is auto-detected (8 kHz to 48 kHz). Mono and stereo are both supported; stereo is downmixed to mono before inference. For streaming input, use the WebSocket endpoint (P4 product) instead.`,
      },
    ],
  };
}

// ─────────────────────────────────────────────────────────────
// Translation cluster content (e.g., /translate/urdu-to-english)
// ─────────────────────────────────────────────────────────────
function translationContent(cluster: Cluster, _pillar: Pillar): ClusterContent {
  // Parse the slug: "urdu-to-english" → from="urdu", to="english"
  const parts = cluster.slug.split("-to-");
  const fromSlug = parts[0] || "urdu";
  const toSlug = parts[1] || "english";
  const from = langMeta(fromSlug);
  const to = langMeta(toSlug);

  return {
    h1: cluster.title.replace(/\s*[|–—].*$/, ""),
    intro: `${from.name} to ${to.name} translation API — speech and text. ${from.name} audio in, ${to.name} text out, no intermediate transcription step required. Powered by Whisper large-v3 (ASR) + MADLAD-400 7B (translation), both commercially-licensed (${from.name === "English" ? "MIT" : "MIT"} + Apache 2.0). Priced at $0.80 per hour of audio. ${from.name} is spoken by ${from.speakers} people; ${to.name} by ${to.speakers}. This pair serves the diaspora, international journalism, content localization, and education markets.`,
    howItWorks: [
      {
        heading: "1. Upload your audio or text",
        body: `For speech translation: POST your ${from.name} audio file (MP3, WAV, M4A, FLAC; up to 5 GB). For text translation: POST your ${from.name} text (UTF-8, up to 100KB per request). Both endpoints accept the same authentication and rate-limiting.`,
      },
      {
        heading: "2. Two-stage pipeline runs on serverless GPU",
        body: `Stage 1: Whisper large-v3 transcribes the ${from.name} audio to ${from.name} text (ASR). Stage 2: MADLAD-400 7B translates ${from.name} → ${to.name} (MT). Both run on RunPod Serverless A100 80GB GPUs with per-second billing. The two stages are pipelined — stage 2 starts as soon as the first segments from stage 1 are ready.`,
      },
      {
        heading: `3. Receive the ${to.name} translation`,
        body: `The response includes: (a) the original ${from.name} transcript with timestamps, (b) the ${to.name} translation aligned by segment, (c) word-level confidence scores. For speech input, end-to-end latency is under 45 seconds for a 1-hour file. For text input, latency is under 2 seconds for 1000 tokens.`,
      },
    ],
    pricing: [
      { label: "Speech translation (per hr audio)", value: "$0.80", note: "ASR + MT combined" },
      { label: "Text translation (per 1K tokens)", value: "$0.002", note: "MADLAD-400 only" },
      { label: "GPU cost per hr audio", value: "$0.121", note: "Whisper + MADLAD on A100" },
      { label: "Gross margin", value: "83.9%", note: "After COGS" },
      { label: "Free tier", value: "30 min/mo", note: "Speech; 100K tokens text" },
    ],
    benchmark: [
      { metric: "ASR model", value: "Whisper large-v3 (MIT)" },
      { metric: "MT model", value: "MADLAD-400 7B (Apache 2.0)" },
      { metric: `${from.name} ASR WER`, value: from.whisperWer },
      { metric: "Languages supported", value: "450 (MADLAD-400)" },
      { metric: "GPU", value: "A100 80GB" },
      { metric: "Pipeline RTFx", value: "~40 (combined)" },
    ],
    useCases: [
      `International journalism — ${from.name} news clips translated to ${to.name} for global distribution`,
      `Content localization — ${from.name} podcasts, dramas, and YouTube videos subtitled in ${to.name}`,
      `Education — ${from.name} lectures translated to ${to.name} for diaspora students and researchers`,
      `Religious content — ${from.name} sermons and recitations translated for ${to.name}-speaking diaspora`,
      `Business — ${from.name} meeting recordings translated to ${to.name} for international stakeholders`,
      `Customer support — ${from.name} support calls translated to ${to.name} for global QA teams`,
    ],
    faqs: [
      {
        q: `How accurate is ${from.name} to ${to.name} translation?`,
        a: `Translation quality depends on the ASR stage (Whisper large-v3 achieves ${from.whisperWer} WER on ${from.name}) and the MT stage (MADLAD-400 7B is a 450-language model with strong performance on ${from.name}→${to.name}). For conversational audio, expect production-grade quality for general content; technical, legal, or medical content may require post-editing. Awaaz offers optional human post-editing at $0.10-$0.30 per word.`,
      },
      {
        q: `How is this different from Google Translate or DeepL?`,
        a: `Google Translate and DeepL are text-only translation services. Awaaz accepts ${from.name} audio directly — no need to first transcribe with a separate tool. They also don't expose the underlying model or allow fine-tuning. Awaaz runs on open-source models (Whisper + MADLAD-400) with full model card transparency, and supports 450 languages versus DeepL's 32. DeepL is stronger on European language pairs; Awaaz is stronger on South-Asian and African pairs.`,
      },
      {
        q: `Can I get just the ${from.name} transcript without translation?`,
        a: `Yes — use the /transcribe/${fromSlug} endpoint instead. It returns only the ${from.name} transcript at $0.50 per hour of audio (versus $0.80 for the combined translation pipeline). The translation endpoint is for when you need the ${to.name} output specifically.`,
      },
      {
        q: `Is the translation real-time or batch?`,
        a: `Batch by default (P3 product) — upload a file, receive the translation when complete. Real-time streaming translation (P4 product, coming Q1 2027) will use faster-whisper for the ASR stage and a distilled MADLAD variant for the MT stage, targeting sub-second latency over WebSocket.`,
      },
    ],
  };
}

// ─────────────────────────────────────────────────────────────
// Speech-to-text informational cluster content (e.g., /speech-to-text/what-is-asr)
// ─────────────────────────────────────────────────────────────
function speechToTextContent(cluster: Cluster, _pillar: Pillar): ClusterContent {
  const topicMap: Record<string, { intro: string; sections: { heading: string; body: string }[] }> = {
    "what-is-asr": {
      intro: "Automatic Speech Recognition (ASR), also called speech-to-text (STT), is the technology that converts spoken audio into written text. Modern ASR systems use deep neural networks — typically transformer-based sequence models — trained on thousands of hours of transcribed audio. This page explains how ASR works, what makes one model better than another, and how to choose the right ASR API for your use case.",
      sections: [
        { heading: "How modern ASR works", body: "An ASR model takes an audio waveform (or its mel-spectrogram representation) as input and outputs a sequence of tokens — characters, subwords, or words. The dominant architecture since 2022 is the encoder-decoder transformer, popularized by OpenAI's Whisper. The encoder converts audio into a sequence of hidden states; the decoder autoregressively generates text tokens conditioned on those states. NVIDIA's Parakeet TDT replaces the decoder with a token-and-duration transducer, which is dramatically faster." },
        { heading: "The two metrics that matter: WER and RTFx", body: "Word Error Rate (WER) measures accuracy — the percentage of words the model gets wrong (substitutions + insertions + deletions divided by total words). Lower is better. Real-Time Factor (RTFx) measures speed — how many seconds of audio the model processes per second of GPU time. Higher is better. An RTFx of 30 means 1 hour of audio processes in 2 minutes of GPU time. Parakeet TDT 0.6B-v2 achieves RTFx 3,380, making it 112× faster than Whisper large-v3." },
        { heading: "Streaming vs batch ASR", body: "Batch ASR processes a complete audio file and returns the transcript when done — best for podcasts, meetings, call recordings. Streaming ASR transcribes audio as it arrives, with median latency under 500ms — best for live captions, voice agents, and meeting transcription. Streaming costs more per hour because the GPU cannot scale-to-zero between utterances." },
      ],
    },
    "parakeet-vs-whisper": {
      intro: "NVIDIA Parakeet TDT 0.6B-v2 (released May 2025) and OpenAI Whisper large-v3 (released November 2023) are the two strongest open-source English ASR models. Parakeet wins on speed (RTFx 3,380 vs 30 — 112× faster); Whisper wins on language coverage (99 languages vs English-only). This page compares them on accuracy, speed, cost, and use case fit.",
      sections: [
        { heading: "Accuracy comparison", body: "On the Hugging Face Open ASR Leaderboard (November 2026), Parakeet TDT 0.6B-v2 achieves 6.05% WER on English; Whisper large-v3 achieves 8.18% WER. Parakeet is materially more accurate on English despite being 2.5× smaller (600M vs 1.55B parameters). Whisper large-v3's advantage is multilingual coverage — 99 languages including Urdu, Hindi, Punjabi, Bengali, Arabic." },
        { heading: "Speed comparison", body: "Parakeet's RTFx of 3,380 means 1 hour of audio processes in 1.07 seconds of GPU time. Whisper large-v3's RTFx of 30 means 1 hour of audio takes 120 seconds of GPU time. On a $0.34/hr RTX 4090, that's $0.0001 vs $0.033 of GPU cost per hour of audio — a 330× cost advantage for Parakeet on English. This is why Awaaz uses Parakeet for English bulk transcription (P1) and Whisper for South-Asian languages (P2)." },
        { heading: "Which to choose", body: "Choose Parakeet for English-only workloads where cost matters (podcasts, call centers, meeting transcription). Choose Whisper large-v3 when you need any non-English language, or when you need a single model for mixed-language audio (e.g., Urdu-English code-switching common in South Asian content). Awaaz exposes both via the same API — route based on the detected or specified language." },
      ],
    },
    "wer-explained": {
      intro: "Word Error Rate (WER) is the standard metric for measuring ASR accuracy. It's the percentage of words the model transcribes incorrectly, counting three error types: substitutions (wrong word), insertions (extra word), and deletions (missing word). This page explains how WER is calculated, what counts as a 'good' WER, and why WER alone doesn't tell the whole story.",
      sections: [
        { heading: "WER formula", body: "WER = (S + I + D) / N, where S = substitutions, I = insertions, D = deletions, N = total words in the reference transcript. A WER of 0% means perfect transcription. A WER of 100% means every word is wrong. WER can exceed 100% if the model inserts many extra words." },
        { heading: "What's a good WER", body: "It depends on the use case. For voicemail transcription, 20% WER is acceptable. For podcast show notes, 10% is fine. For legal or medical transcription, you need under 5% — typically achieved only with human review. Whisper large-v3 gets ~8% on English; Parakeet gets ~6%. For Urdu, Whisper gets ~30-50% — not production-ready without post-processing." },
        { heading: "Why WER isn't everything", body: "WER treats all word errors equally, but some errors matter more than others. Substituting 'their' for 'there' is a spelling error that doesn't affect comprehension; substituting 'cancer' for 'answer' in a medical transcript is catastrophic. WER also doesn't capture punctuation, speaker diarization, or formatting errors. For production use, complement WER with domain-specific evaluation." },
      ],
    },
  };

  const topic = topicMap[cluster.slug] || {
    intro: `${cluster.keyword} — explained for developers and product teams. Part of Awaaz's speech-to-text knowledge base, covering ASR models, benchmarks, and deployment patterns.`,
    sections: [
      { heading: "Overview", body: `${cluster.title.replace(/\s*[|–—].*$/, "")} is a key concept in modern speech-to-text systems. Understanding it helps you choose the right ASR model and deployment strategy for your use case.` },
    ],
  };

  return {
    h1: cluster.title.replace(/\s*[|–—].*$/, ""),
    intro: topic.intro,
    howItWorks: topic.sections,
    pricing: [
      { label: "Related product", value: "Awaaz ASR API", note: "/transcription-api" },
      { label: "English bulk", value: "$0.20/hr", note: "Parakeet TDT" },
      { label: "South-Asian premium", value: "$0.50/hr", note: "Whisper large-v3" },
    ],
    benchmark: [
      { metric: "Parakeet TDT 0.6B-v2 WER (EN)", value: "6.05%" },
      { metric: "Whisper large-v3 WER (EN)", value: "8.18%" },
      { metric: "Whisper large-v3 WER (Urdu)", value: "~30-50%" },
      { metric: "Parakeet RTFx", value: "3,380" },
      { metric: "Whisper RTFx", value: "30" },
    ],
    useCases: [
      "Choosing the right ASR model for your product",
      "Benchmarking your current ASR provider against open-source alternatives",
      "Understanding ASR pricing and cost structures",
      "Evaluating ASR for low-resource languages",
    ],
    faqs: [
      {
        q: `What is ${cluster.keyword}?`,
        a: topic.intro.substring(0, 300) + "...",
      },
      {
        q: "Which ASR model should I use?",
        a: "For English-only: NVIDIA Parakeet TDT 0.6B-v2 (fastest, cheapest, most accurate on English). For any other language: OpenAI Whisper large-v3 (99-language coverage). For real-time streaming: faster-whisper (CTranslate2 implementation of Whisper, MIT license). For South-Asian languages with production quality: Awaaz's Whisper + post-processing pipeline.",
      },
      {
        q: "How much does ASR cost?",
        a: "Awaaz charges $0.20/hr for English (Parakeet) and $0.50/hr for South-Asian languages (Whisper). OpenAI Whisper API charges $0.36/hr. Deepgram Nova-3 charges $0.46/hr. AssemblyAI charges $0.15/hr. RunPod's generic Faster-Whisper endpoint charges ~$0.06/hr but provides no productization. Self-hosting Whisper large-v3 on a rented A100 costs $300-800/month in GPU time alone.",
      },
    ],
  };
}

// ─────────────────────────────────────────────────────────────
// Tools cluster content (e.g., /tools/transcription-cost-calculator)
// ─────────────────────────────────────────────────────────────
function toolsContent(cluster: Cluster, _pillar: Pillar): ClusterContent {
  return {
    h1: cluster.title.replace(/\s*[|–—].*$/, ""),
    intro: `${cluster.title.replace(/\s*[|–—].*$/, "")} — a free online tool from Awaaz. ${cluster.intent === "commercial" ? "Compare pricing across major transcription APIs before you commit." : "Calculate and estimate before you build."} No signup required; results are computed in your browser.`,
    howItWorks: [
      { heading: "Free to use", body: "This tool is free and requires no signup. It exists to help developers and product teams make informed decisions about ASR and MT providers — including when Awaaz is not the right fit." },
      { heading: "How the math works", body: "Pricing calculations use publicly-listed rates from each provider's pricing page as of December 2026. Rates are updated quarterly. All calculations run client-side in your browser; no data is sent to any server." },
      { heading: "When you're ready to ship", body: "If the tool helps you decide Awaaz is the right fit, the API docs are at /docs/quickstart. If another provider wins on your specific use case, use them — we'd rather earn your business on merit than lock-in." },
    ],
    pricing: [
      { label: "This tool", value: "Free", note: "No signup" },
      { label: "Awaaz API (if you choose it)", value: "$0.20-$0.80/hr", note: "Per product" },
      { label: "Free tier", value: "60 min/mo", note: "No card required" },
    ],
    benchmark: [
      { metric: "Tool type", value: cluster.intent },
      { metric: "Data freshness", value: "December 2026" },
      { metric: "Providers compared", value: "8+ APIs" },
      { metric: "Runs client-side", value: "Yes" },
    ],
    useCases: [
      "Compare transcription API pricing before committing",
      "Estimate monthly costs for your audio volume",
      "Benchmark accuracy claims against published WER",
      "Decide between self-hosting and managed API",
    ],
    faqs: [
      {
        q: "Is this tool really free?",
        a: "Yes. No signup, no email, no API key required. The tool runs entirely in your browser. Awaaz provides these tools as a marketing investment — if they're useful, some users will try the Awaaz API. If not, the tools still earn backlinks and search traffic.",
      },
      {
        q: "How current are the pricing numbers?",
        a: "Provider rates are pulled from each provider's public pricing page as of December 2026 and updated quarterly. Always verify the current rate on the provider's own page before signing a contract. Awaaz's own rates are listed at /pricing.",
      },
      {
        q: "Can I embed this tool on my own site?",
        a: "Not yet — embeddable widgets are on the roadmap for Q1 2027. If you want to be notified when they ship, email hello@awaazen.com.",
      },
    ],
  };
}

// ─────────────────────────────────────────────────────────────
// Generic fallback (shouldn't hit, but safety net)
// ─────────────────────────────────────────────────────────────
function genericContent(cluster: Cluster, _pillar: Pillar): ClusterContent {
  return {
    h1: cluster.title.replace(/\s*[|–—].*$/, ""),
    intro: `${cluster.keyword} — ${cluster.title}. Part of the Awaaz transcription and translation API knowledge base.`,
    howItWorks: [
      { heading: "Overview", body: `This page covers ${cluster.keyword} in the context of modern ASR and MT systems.` },
    ],
    pricing: [
      { label: "Awaaz English bulk", value: "$0.20/hr" },
      { label: "Awaaz South-Asian", value: "$0.50/hr" },
      { label: "Awaaz Speech→English", value: "$0.80/hr" },
    ],
    benchmark: [],
    useCases: [],
    faqs: [
      { q: `What is ${cluster.keyword}?`, a: cluster.title },
    ],
  };
}
