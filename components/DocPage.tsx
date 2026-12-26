import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

/**
 * DocPage — shared shell for static document pages (legal, company).
 * Keeps long-form typography consistent without the @tailwindcss/typography
 * plugin, and guarantees every static page ships Header/Footer + container.
 */
export function DocPage(opts: {
  kicker: string;
  title: string;
  intro: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="container-7xl py-16">
          <div className="max-w-3xl">
            <span className="pill pill-accent mb-4">{opts.kicker}</span>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)]">
              {opts.title}
            </h1>
            <p className="mt-4 text-[var(--color-muted)] leading-relaxed">{opts.intro}</p>
            {opts.updated && (
              <p className="mt-3 text-xs text-[var(--color-muted)]">Last updated: {opts.updated}</p>
            )}
            <div className="mt-10 text-[15px] leading-relaxed text-[var(--color-ink-2)] [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:text-[var(--color-ink)] [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-semibold [&_h3]:text-[var(--color-ink)] [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-2 [&_a]:text-[var(--color-accent)] [&_a]:underline">
              {opts.children}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

/** Internal convenience re-export so doc pages can link without a second import. */
export { Link as DocLink };
