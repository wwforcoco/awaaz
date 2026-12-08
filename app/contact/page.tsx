import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Contact Awaaz — Early Access, Support & Partnerships",
  description:
    "Get in touch about early API access, volume pricing for call-center and media workloads, model coverage requests, or privacy questions. Email hello@awaazen.com or open a GitHub issue.",
  path: "/contact",
});

const channels = [
  {
    title: "Early API access",
    body: "Accounts are opening in waves while we scale GPU capacity. Email us with your monthly audio volume, source languages, and whether you need batch or streaming — we will prioritize your integration and send a key with $5 free credit.",
    action: "hello@awaazen.com",
    href: "mailto:hello@awaazen.com?subject=Awaaz%20early%20access%20request",
    cta: "Email about early access",
  },
  {
    title: "Technical questions & bug reports",
    body: "The repo is public — open an issue with your model, language pair and (if possible) a short audio sample description. No secrets in the issue, please.",
    action: "github.com/wwforcoco/awaaz",
    href: site.social.github,
    cta: "Open a GitHub issue",
  },
  {
    title: "Volume & enterprise",
    body: "Call-center exports, podcast networks, media archives: if you process more than roughly 100 audio hours per month, ask about committed-use pricing and zero-retention processing (audio handled in memory, never persisted).",
    action: "hello@awaazen.com",
    href: "mailto:hello@awaazen.com?subject=Awaaz%20volume%20pricing",
    cta: "Email about volume pricing",
  },
];

export default function ContactPage() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="container-7xl py-16">
          <div className="max-w-3xl">
            <span className="pill pill-accent mb-4">Contact</span>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)] text-pretty">
              Talk to the people running the GPUs.
            </h1>
            <p className="mt-5 text-lg text-[var(--color-muted)] leading-relaxed">
              One founder-run team, no ticket maze. We reply to email within 1-2 business days,
              usually faster.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {channels.map((c) => (
              <div key={c.title} className="flex flex-col rounded-2xl border border-[var(--color-line)] p-6">
                <h2 className="text-lg font-bold text-[var(--color-ink)]">{c.title}</h2>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-[var(--color-ink-2)]">{c.body}</p>
                <p className="mt-4 text-xs text-[var(--color-muted)]">{c.action}</p>
                <a
                  href={c.href}
                  className="btn btn-primary mt-4 self-start text-sm"
                  {...(c.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                >
                  {c.cta}
                  <span aria-hidden>→</span>
                </a>
              </div>
            ))}
          </div>

          <div className="mt-12 max-w-3xl rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-2)] p-6">
            <h2 className="font-bold text-[var(--color-ink)]">What to include in your first email</h2>
            <ul className="mt-4 list-disc space-y-2 pl-6 text-sm leading-relaxed text-[var(--color-ink-2)]">
              <li>Monthly audio volume (hours) and growth expectations</li>
              <li>Source languages and whether output needs translation to English</li>
              <li>Batch files, live streams, or both</li>
              <li>Retention requirements — default 7-day storage or zero-retention</li>
              <li>Anything about audio quality: phone calls, code-switching, noisy field recordings</li>
            </ul>
            <p className="mt-5 text-sm text-[var(--color-muted)]">
              Data-privacy requests (access or deletion) are handled through the same address — see
              our <Link href="/legal/privacy" className="text-[var(--color-accent)] underline">privacy policy</Link>.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
