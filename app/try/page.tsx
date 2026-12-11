import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { TryPlayground } from "@/components/TryPlayground";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Try Awaaz — Transcribe Audio in Your Browser",
    description:
      "Paste a link to an audio file and see Whisper large-v3 transcription in seconds. A live demo of the Awaaz transcription API.",
    path: "/try",
  }),
  robots: { index: false, follow: false },
};

export default function TryPage() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="container-7xl py-16">
          <div className="max-w-3xl">
            <span className="pill pill-accent mb-4">Live demo</span>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)] text-pretty">
              Try transcription &amp; translation right now.
            </h1>
            <p className="mt-5 text-lg text-[var(--color-muted)] leading-relaxed">
              Upload an audio file, paste a public link, or type text, press one button, and get the result back —
              speech-to-text, audio translated to English, and English &harr; Urdu text translation. This page
              calls the same API your products will use — no commands, no setup. Check your usage at{" "}
              <a className="underline text-[var(--color-accent)]" href="/dashboard">/dashboard</a>.
            </p>
          </div>
          <TryPlayground />
        </div>
      </main>
      <Footer />
    </>
  );
}
