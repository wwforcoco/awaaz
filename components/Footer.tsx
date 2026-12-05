import Link from "next/link";
import { site } from "@/lib/site";
import { pillars } from "@/lib/keywords";
import { clusterUrl } from "@/lib/seo";

/**
 * Footer — heavy internal linking + Organization NAP consistency.
 * Search engines use footer links to understand site structure.
 */
export function Footer() {
  return (
    <footer className="dark-section bg-ink-gradient text-white">
      <div className="container-7xl py-16">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
          {/* Brand */}
          <div className="col-span-2">
            <Link href="/" className="flex items-center gap-2 font-bold text-lg">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-accent)] text-white text-sm font-bold"
                aria-hidden
              >
                a
              </span>
              awaaz
            </Link>
            <p className="mt-4 text-sm text-white/60 max-w-xs leading-relaxed">
              Serverless transcription &amp; translation API for the 350M speakers
              every other provider ignores. Built in Karachi, runs on RunPod + Cloudflare.
            </p>
            <p className="mt-4 text-xs text-white/40">
              {site.org.legalName} · Founded {site.org.foundingDate} · {site.org.founder}
            </p>
          </div>

          {/* Pillar 1: Products */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-3">
              Products
            </h3>
            <ul className="space-y-2">
              {pillars[0].clusters.slice(0, 6).map((c) => (
                <li key={c.slug}>
                  <Link
                    href={clusterUrl(c, pillars[0])}
                    className="text-sm text-white/70 hover:text-[var(--color-accent-3)]"
                  >
                    {c.keyword}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Pillar 2: Translation */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-3">
              Translation
            </h3>
            <ul className="space-y-2">
              {pillars[1].clusters.slice(0, 6).map((c) => (
                <li key={c.slug}>
                  <Link
                    href={clusterUrl(c, pillars[1])}
                    className="text-sm text-white/70 hover:text-[var(--color-accent-3)]"
                  >
                    {c.keyword}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-3">
              Company
            </h3>
            <ul className="space-y-2">
              <li><Link href="/docs" className="text-sm text-white/70 hover:text-[var(--color-accent-3)]">API docs</Link></li>
              <li><Link href="/pricing" className="text-sm text-white/70 hover:text-[var(--color-accent-3)]">Pricing</Link></li>
              <li><Link href="/blog" className="text-sm text-white/70 hover:text-[var(--color-accent-3)]">Blog</Link></li>
              <li><Link href="/about" className="text-sm text-white/70 hover:text-[var(--color-accent-3)]">About</Link></li>
              <li><Link href="/contact" className="text-sm text-white/70 hover:text-[var(--color-accent-3)]">Contact</Link></li>
              <li><a href={site.social.github} className="text-sm text-white/70 hover:text-[var(--color-accent-3)]">GitHub</a></li>
            </ul>
          </div>
        </div>

        {/* Model attribution (CC-BY-4.0 requirement) */}
        <div className="border-t border-white/10 pt-6">
          <p className="text-xs text-white/40 leading-relaxed">
            <strong className="text-white/60">Model attribution:</strong> Awaaz serves NVIDIA Parakeet TDT 0.6B-v2
            (CC-BY-4.0), NVIDIA Canary-1B-v2 (CC-BY-4.0), OpenAI Whisper large-v3 (MIT), Google MADLAD-400 (Apache 2.0),
            and faster-whisper (MIT). All model cards and original publications are linked in the API response metadata
            and on the <Link href="/docs/models" className="underline">models documentation page</Link>.
          </p>
          <p className="mt-3 text-xs text-white/40">
            &copy; 2026 {site.org.legalName}. All rights reserved.{" "}
            <Link href="/legal/terms" className="hover:text-white/60">Terms</Link> ·{" "}
            <Link href="/legal/privacy" className="hover:text-white/60">Privacy</Link> ·{" "}
            <Link href="/legal/dpa" className="hover:text-white/60">DPA</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
