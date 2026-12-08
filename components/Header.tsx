import Link from "next/link";
import { site } from "@/lib/site";

export function Header() {
  return (
    <header className="sticky top-0 z-50 backdrop-blur-md bg-[var(--color-paper)]/85 border-b border-[var(--color-line)]">
      <nav className="container-7xl flex h-16 items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg text-[var(--color-ink)]">
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-ink)] text-white text-sm font-bold"
            aria-hidden
          >
            a
          </span>
          <span>awaaz</span>
          <span className="pill pill-accent" style={{ marginLeft: 4 }}>beta</span>
        </Link>

        <ul className="hidden md:flex items-center gap-1">
          {site.nav.primary.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="px-3 py-2 text-sm font-medium text-[var(--color-ink)] hover:text-[var(--color-accent)] rounded-md hover:bg-[var(--color-paper-2)] transition-colors"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <Link href="/transcription-api" className="hidden sm:inline-flex btn btn-ghost text-sm">
            API
          </Link>
          <Link href="/#get-started" className="btn btn-primary text-sm">
            Get API key
          </Link>
          {/* Mobile menu — <details> pattern, zero JavaScript (keeps the page fully server-rendered) */}
          <details className="relative md:hidden">
            <summary className="btn btn-ghost text-sm px-3" aria-label="Open menu">
              ☰
            </summary>
            <ul
              className="absolute right-0 top-12 z-50 w-60 rounded-xl border border-[var(--color-line)] bg-white shadow-lg p-2 flex flex-col"
            >
              {[...site.nav.primary, ...site.nav.secondary].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="block px-3 py-2 text-sm text-[var(--color-ink)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-accent)] rounded-md"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </nav>
    </header>
  );
}
