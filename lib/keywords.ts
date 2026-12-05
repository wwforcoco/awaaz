/**
 * Awaaz — Keyword & Topic Cluster Database
 *
 * The SEO strategy is built on a topic-cluster architecture:
 *   - 4 pillar pages (broad keywords, high difficulty)
 *   - Each pillar has 10-30 cluster pages (long-tail keywords, low difficulty)
 *   - All clusters link back to their pillar (internal linking)
 *   - Pillars cross-link where semantically related
 *
 * This file is the source of truth that drives:
 *   - app/sitemap.ts (URL generation)
 *   - app/<pillar>/page.tsx — 4 pillar pages
 *   - app/{transcribe,translate,speech-to-text,tools}/[slug]/page.tsx — 35 cluster pages
 *   - Internal-linking components on the homepage
 */
export type Cluster = {
  slug: string;
  keyword: string;       // Primary SEO keyword
  title: string;         // H1 / page title
  intent: "transactional" | "commercial" | "informational" | "navigational";
  difficulty: "low" | "medium" | "high";
  monthlyVolume: number; // Approx global monthly searches
  cpc: number;           // USD cost-per-click on Google Ads (proxy for commercial value)
  pillar: string;        // Which pillar this cluster belongs to
};

export type Pillar = {
  slug: string;
  keyword: string;
  title: string;
  description: string;
  h1: string;
  clusters: Cluster[];
};

/** Every pillar slug — route files reference these, so a typo is a compile error. */
export const PILLAR_SLUGS = [
  "transcription-api",
  "translation-api",
  "speech-to-text",
  "tools",
] as const;
export type PillarSlug = (typeof PILLAR_SLUGS)[number];

// ─────────────────────────────────────────────────────────────
// Pillar 1: Transcription API
// ─────────────────────────────────────────────────────────────
const transcriptionApi: Pillar = {
  slug: "transcription-api",
  keyword: "transcription API",
  title: "Transcription API — Serverless Speech to Text for Developers",
  description:
    "A serverless transcription API built on Parakeet TDT and Whisper large-v3. 99 languages including Urdu, Hindi, Punjabi. Per-second billing. 1.8× cheaper than OpenAI Whisper API.",
  h1: "Transcription API for Developers Who Need Every Language",
  clusters: [
    { slug: "urdu",            keyword: "urdu transcription",           title: "Urdu Transcription API — Whisper-Powered, Karachi-Built", intent: "transactional", difficulty: "low",  monthlyVolume: 1900, cpc: 0.80, pillar: "transcription-api" },
    { slug: "hindi",           keyword: "hindi transcription",          title: "Hindi Transcription API — Devanagari + Romanized Output", intent: "transactional", difficulty: "low",  monthlyVolume: 2900, cpc: 0.70, pillar: "transcription-api" },
    { slug: "punjabi",         keyword: "punjabi transcription",        title: "Punjabi Transcription API — Gurmukhi + Shahmukhi Support", intent: "transactional", difficulty: "low",  monthlyVolume: 720,  cpc: 0.60, pillar: "transcription-api" },
    { slug: "bengali",         keyword: "bengali transcription",        title: "Bengali Transcription API — Bangla ASR for Bangladeshi & Indian Audio", intent: "transactional", difficulty: "low", monthlyVolume: 590, cpc: 0.50, pillar: "transcription-api" },
    { slug: "sindhi",          keyword: "sindhi transcription",         title: "Sindhi Transcription API — Low-Resource Language Specialty", intent: "transactional", difficulty: "low", monthlyVolume: 170, cpc: 0.45, pillar: "transcription-api" },
    { slug: "pashto",          keyword: "pashto transcription",         title: "Pashto Transcription API — Afghan & Pakistani Audio ASR", intent: "transactional", difficulty: "low", monthlyVolume: 210, cpc: 0.50, pillar: "transcription-api" },
    { slug: "arabic",          keyword: "arabic transcription api",     title: "Arabic Transcription API — MSA + Gulf + Egyptian Dialects", intent: "transactional", difficulty: "medium", monthlyVolume: 1300, cpc: 1.10, pillar: "transcription-api" },
    { slug: "spanish",         keyword: "spanish transcription api",    title: "Spanish Transcription API — Latin American + Castilian", intent: "transactional", difficulty: "medium", monthlyVolume: 1600, cpc: 0.90, pillar: "transcription-api" },
    { slug: "english",         keyword: "english transcription api",    title: "English Transcription API — Parakeet TDT 0.6B-v2 (89% GM)", intent: "transactional", difficulty: "high",   monthlyVolume: 4400, cpc: 2.50, pillar: "transcription-api" },
    { slug: "podcast",         keyword: "podcast transcription api",    title: "Podcast Transcription API — Show Notes, Chapters, Search", intent: "commercial", difficulty: "medium", monthlyVolume: 880, cpc: 1.40, pillar: "transcription-api" },
    { slug: "meeting",         keyword: "meeting transcription api",    title: "Meeting Transcription API — Zoom, Meet, Teams, Otter Alternative", intent: "commercial", difficulty: "medium", monthlyVolume: 720, cpc: 1.80, pillar: "transcription-api" },
    { slug: "call-center",     keyword: "call center transcription",    title: "Call Center Transcription API — QA + Compliance at Scale", intent: "commercial", difficulty: "low", monthlyVolume: 390, cpc: 2.20, pillar: "transcription-api" },
    { slug: "whisper-alternative", keyword: "whisper api alternative",  title: "Whisper API Alternative — 1.8× Cheaper, South-Asian Specialty", intent: "commercial", difficulty: "low", monthlyVolume: 210, cpc: 1.90, pillar: "transcription-api" },
    { slug: "open-source",     keyword: "open source transcription api", title: "Open-Source Transcription API — MIT, Apache 2.0, CC-BY-4.0 Models", intent: "commercial", difficulty: "low", monthlyVolume: 170, cpc: 1.20, pillar: "transcription-api" },
  ],
};

// ─────────────────────────────────────────────────────────────
// Pillar 2: Translation API
// ─────────────────────────────────────────────────────────────
const translationApi: Pillar = {
  slug: "translation-api",
  keyword: "translation API",
  title: "Translation API — Speech & Text Translation for 450+ Languages",
  description:
    "A translation API for text and speech. MADLAD-400 covers 450 languages; TranslateGemma 130. Specialty in Urdu-to-English, Hindi-to-English, Punjabi-to-English speech translation.",
  h1: "Translation API for 450+ Languages, Built on MADLAD-400",
  clusters: [
    { slug: "urdu-to-english",   keyword: "urdu to english translation",   title: "Urdu to English Translation API — Speech & Text", intent: "transactional", difficulty: "low",  monthlyVolume: 5400, cpc: 0.50, pillar: "translation-api" },
    { slug: "hindi-to-english",  keyword: "hindi to english translation",  title: "Hindi to English Translation API — Speech & Text", intent: "transactional", difficulty: "low",  monthlyVolume: 8100, cpc: 0.45, pillar: "translation-api" },
    { slug: "punjabi-to-english",keyword: "punjabi to english translation",title: "Punjabi to English Translation API",                intent: "transactional", difficulty: "low",  monthlyVolume: 1300, cpc: 0.40, pillar: "translation-api" },
    { slug: "bengali-to-english",keyword: "bengali to english translation",title: "Bengali to English Translation API",                intent: "transactional", difficulty: "low",  monthlyVolume: 880,  cpc: 0.40, pillar: "translation-api" },
    { slug: "arabic-to-english", keyword: "arabic to english translation", title: "Arabic to English Translation API",                 intent: "transactional", difficulty: "low",  monthlyVolume: 2700, cpc: 0.80, pillar: "translation-api" },
    { slug: "spanish-to-english",keyword: "spanish to english translation",title: "Spanish to English Translation API",                intent: "transactional", difficulty: "low",  monthlyVolume: 3600, cpc: 0.70, pillar: "translation-api" },
    { slug: "speech-translation",keyword: "speech translation api",        title: "Speech Translation API — Audio In, Text Out",       intent: "commercial", difficulty: "medium", monthlyVolume: 590,  cpc: 1.50, pillar: "translation-api" },
    { slug: "deepl-alternative", keyword: "deepl alternative",             title: "DeepL Alternative — 450 Languages, Open-Source",    intent: "commercial", difficulty: "medium", monthlyVolume: 1300, cpc: 1.10, pillar: "translation-api" },
  ],
};

// ─────────────────────────────────────────────────────────────
// Pillar 3: Speech to Text (informational / top-of-funnel)
// ─────────────────────────────────────────────────────────────
const speechToText: Pillar = {
  slug: "speech-to-text",
  keyword: "speech to text",
  title: "Speech to Text — Open-Source ASR Explained",
  description:
    "A guide to modern speech-to-text (ASR) technology. Compare Parakeet, Whisper, Canary, Voxtral. Understand WER, RTFx, streaming vs batch. Pick the right model for your use case.",
  h1: "Speech to Text: A 2026 Guide to Open-Source ASR Models",
  clusters: [
    { slug: "what-is-asr",         keyword: "what is speech to text",       title: "What Is Speech to Text? ASR Explained for Developers", intent: "informational", difficulty: "low",    monthlyVolume: 9900, cpc: 0.80, pillar: "speech-to-text" },
    { slug: "parakeet-vs-whisper", keyword: "parakeet vs whisper",          title: "Parakeet TDT vs Whisper large-v3 — Benchmark 2026",  intent: "informational", difficulty: "low",    monthlyVolume: 320,  cpc: 0.30, pillar: "speech-to-text" },
    { slug: "whisper-models",      keyword: "whisper models compared",      title: "Whisper Models Compared — Tiny, Base, Small, Large, Turbo", intent: "informational", difficulty: "low", monthlyVolume: 480, cpc: 0.40, pillar: "speech-to-text" },
    { slug: "wer-explained",       keyword: "word error rate",              title: "Word Error Rate (WER) — How ASR Accuracy Is Measured", intent: "informational", difficulty: "low", monthlyVolume: 720, cpc: 0.30, pillar: "speech-to-text" },
    { slug: "rtfx-explained",      keyword: "real time factor asr",         title: "Real-Time Factor (RTFx) — ASR Speed Explained",      intent: "informational", difficulty: "low",    monthlyVolume: 170,  cpc: 0.20, pillar: "speech-to-text" },
    { slug: "streaming-vs-batch",  keyword: "streaming vs batch asr",       title: "Streaming vs Batch ASR — When to Use Each",          intent: "informational", difficulty: "low",    monthlyVolume: 140,  cpc: 0.40, pillar: "speech-to-text" },
    { slug: "diarization",         keyword: "speaker diarization",          title: "Speaker Diarization — Multi-Speaker ASR",            intent: "informational", difficulty: "low",    monthlyVolume: 880,  cpc: 0.50, pillar: "speech-to-text" },
    { slug: "urdu-asr-accuracy",   keyword: "urdu asr accuracy",            title: "Urdu ASR Accuracy — Why Whisper Gets 33% WER",       intent: "informational", difficulty: "low",    monthlyVolume: 50,   cpc: 0.10, pillar: "speech-to-text" },
  ],
};

// ─────────────────────────────────────────────────────────────
// Pillar 4: Free Tools (lead magnets — top-of-funnel + backlinks)
// ─────────────────────────────────────────────────────────────
const freeTools: Pillar = {
  slug: "tools",
  keyword: "transcription tools",
  title: "Free Transcription & Translation Tools",
  description:
    "Free online tools for transcription and translation. Cost calculator, model benchmark comparison, audio format converter, accuracy estimator. No signup required.",
  h1: "Free Transcription & Translation Tools",
  clusters: [
    { slug: "transcription-cost-calculator",   keyword: "transcription cost calculator",   title: "Transcription Cost Calculator — Compare 8 APIs",     intent: "commercial", difficulty: "low", monthlyVolume: 210, cpc: 1.20, pillar: "tools" },
    { slug: "whisper-vs-parakeet-benchmark",   keyword: "whisper benchmark",                title: "Whisper vs Parakeet Benchmark — Live RTFx + WER",   intent: "informational", difficulty: "low", monthlyVolume: 90, cpc: 0.30, pillar: "tools" },
    { slug: "audio-format-converter",          keyword: "audio format converter",           title: "Audio Format Converter — MP3, WAV, M4A, FLAC, OGG", intent: "informational", difficulty: "low", monthlyVolume: 2400, cpc: 0.40, pillar: "tools" },
    { slug: "translation-accuracy-estimator",  keyword: "translation accuracy",             title: "Translation Accuracy Estimator — By Language Pair", intent: "informational", difficulty: "low", monthlyVolume: 60, cpc: 0.20, pillar: "tools" },
    { slug: "audio-duration-calculator",       keyword: "audio duration calculator",        title: "Audio Duration Calculator — Pricing Estimate",      intent: "informational", difficulty: "low", monthlyVolume: 320, cpc: 0.30, pillar: "tools" },
  ],
};

export const pillars: Pillar[] = [transcriptionApi, translationApi, speechToText, freeTools];

// Flatten all clusters for sitemap generation + internal-link components
export const allClusters: Cluster[] = pillars.flatMap((p) => p.clusters);

// Helper: get pillar by slug
export function getPillar(slug: string): Pillar | undefined {
  return pillars.find((p) => p.slug === slug);
}

// Helper: get cluster by pillar + slug
export function getCluster(pillarSlug: string, clusterSlug: string): Cluster | undefined {
  return pillars.find((p) => p.slug === pillarSlug)?.clusters.find((c) => c.slug === clusterSlug);
}

// Helper: get related clusters (same pillar, excluding self)
export function getRelatedClusters(cluster: Cluster, limit = 5): Cluster[] {
  const pillar = pillars.find((p) => p.slug === cluster.pillar);
  if (!pillar) return [];
  return pillar.clusters.filter((c) => c.slug !== cluster.slug).slice(0, limit);
}

// Total page count (for sitemap + bragging rights)
export function totalPages(): number {
  // homepage + 4 pillars + all clusters + 4 tool placeholders + legal pages
  return 1 + pillars.length + allClusters.length + 5;
}
