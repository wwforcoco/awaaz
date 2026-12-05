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
          <Link href="/docs" className="hidden sm:inline-flex btn btn-ghost text-sm">
            Docs
          </Link>
          <Link href="/#get-started" className="btn btn-primary text-sm">
            Get API key
          </Link>
        </div>
      </nav>
    </header>
  );
}
