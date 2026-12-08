/**
 * Awaaz — Site Configuration
 * Central source of truth for SEO-relevant site metadata.
 */
export const site = {
  name: "Awaaz",
  shortName: "Awaaz",
  url: "https://awaazen.com",
  tagline: "Serverless Transcription & Translation API",
  description:
    "Awaaz is a serverless AI transcription and translation API built on open-source models (Parakeet, Whisper, MADLAD-400). Specialty in South-Asian languages: Urdu, Hindi, Punjabi, Sindhi, Pashto, Bengali. 1.8× cheaper than OpenAI Whisper API. Per-second billing, scale-to-zero.",
  // ~158 chars — used as <meta name="description"> (Google truncates ~160)
  shortDescription:
    "Serverless AI transcription & translation API built on open-source models. Urdu, Hindi, Punjabi specialty. From $0.20/hr — 1.8× cheaper than OpenAI Whisper.",
  keywords: [
    "transcription API",
    "translation API",
    "Urdu transcription",
    "Hindi transcription",
    "Whisper API alternative",
    "speech to text API",
    "Punjabi transcription",
    "audio translation",
    "serverless ASR",
  ],
  locale: "en_US",
  defaultLocale: "en",
  supportedLocales: ["en", "ur", "hi", "pa", "ar", "es", "fr", "de"],
  org: {
    legalName: "Awaaz",
    foundingDate: "2026-12-03",
    founder: "Karachi, Pakistan",
    email: "hello@awaazen.com",
    country: "PK",
  },
  social: {
    twitter: "https://twitter.com/awaazdev",
    github: "https://github.com/wwforcoco/awaaz",
    linkedin: "https://linkedin.com/company/awaaz",
    youtube: "https://youtube.com/@awaaz",
  },
  verification: {
    google: "",
    bing: "",
    yandex: "",
  },
  nav: {
    primary: [
      { label: "Products", href: "/#products" },
      { label: "Pricing", href: "/pricing" },
      { label: "Free Tools", href: "/tools" },
      { label: "API", href: "/transcription-api" },
      // "Docs" and "Blog" return when those sections ship (no 404 nav links)
    ],
    secondary: [
      { label: "Urdu Transcription", href: "/transcribe/urdu" },
      { label: "Hindi Transcription", href: "/transcribe/hindi" },
      { label: "Punjabi Transcription", href: "/transcribe/punjabi" },
      { label: "Speech to English", href: "/translate/urdu-to-english" },
    ],
  },
} as const;

export type Site = typeof site;
