/**
 * LanguageGrid — the SEO goldmine.
 * Each language links to /transcribe/[lang] cluster page.
 * These are the long-tail keywords with low competition and clear intent.
 */
const languages = [
  { code: "urdu",    name: "Urdu",    speakers: "230M",  region: "Pakistan · India",     wip: false },
  { code: "hindi",   name: "Hindi",   speakers: "615M",  region: "India",                 wip: false },
  { code: "punjabi", name: "Punjabi", speakers: "150M",  region: "India · Pakistan",      wip: false },
  { code: "bengali", name: "Bengali", speakers: "265M",  region: "Bangladesh · India",    wip: false },
  { code: "sindhi",  name: "Sindhi",  speakers: "32M",   region: "Pakistan",              wip: false },
  { code: "pashto",  name: "Pashto",  speakers: "60M",   region: "Afghanistan · Pakistan", wip: false },
  { code: "arabic",  name: "Arabic",  speakers: "420M",  region: "MENA",                  wip: false },
  { code: "spanish", name: "Spanish", speakers: "560M",  region: "LATAM · Spain",          wip: false },
  { code: "english", name: "English", speakers: "1.5B",  region: "Global",                wip: false },
  { code: "french",  name: "French",  speakers: "320M",  region: "France · Africa · CA",  wip: true },
  { code: "german",  name: "German",  speakers: "130M",  region: "DACH",                  wip: true },
  { code: "portuguese", name: "Portuguese", speakers: "260M", region: "Brazil · Portugal", wip: true },
];

export function LanguageGrid() {
  return (
    <section id="languages" className="container-7xl py-20">
      <div className="max-w-2xl mb-12">
        <span className="pill pill-accent mb-4">Language coverage</span>
        <h2 className="text-3xl sm:text-4xl font-bold">
          Built for the 350M speakers every other API ignores
        </h2>
        <p className="mt-4 text-[var(--color-muted)]">
          Leading speech models cover 99 languages — but commercial APIs optimize only for the top 10.
          Awaaz treats Urdu, Hindi, Punjabi, Bengali, Sindhi, and Pashto as first-class.
          Each language below has a dedicated landing page with pricing, sample output, and benchmark data.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {languages.map((lang) => (
          lang.wip ? (
            // Not yet productized — no cluster page exists yet, so render as a
            // non-link card (avoids 404s that would hurt crawl quality)
            <div key={lang.code} className="card flex flex-col opacity-70" aria-disabled>
              <div className="flex items-start justify-between mb-2">
                <span className="text-base font-bold">{lang.name}</span>
                <span className="pill" style={{ background: "rgba(212, 130, 10, 0.12)", color: "#92621D", fontSize: 10 }}>
                  Q1 2027
                </span>
              </div>
              <p className="text-xs text-[var(--color-muted)]">{lang.speakers} speakers</p>
              <p className="text-xs text-[var(--color-muted)] mt-1">{lang.region}</p>
              <p className="text-xs text-[var(--color-muted)] mt-2 italic">Coming Q1 2027</p>
            </div>
          ) : (
            <a
              key={lang.code}
              href={`/transcribe/${lang.code}`}
              className="card group flex flex-col"
            >
              <div className="flex items-start justify-between mb-2">
                <span className="text-base font-bold">{lang.name}</span>
              </div>
              <p className="text-xs text-[var(--color-muted)]">{lang.speakers} speakers</p>
              <p className="text-xs text-[var(--color-muted)] mt-1">{lang.region}</p>
              <p className="text-xs text-[var(--color-accent-2)] mt-2 group-hover:text-[var(--color-accent)]">
                /transcribe/{lang.code} →
              </p>
            </a>
          )
        ))}
      </div>

      <p className="text-xs text-[var(--color-muted)] mt-6 max-w-2xl">
        Speaker counts: Ethnologue 2024 estimates. Language coverage based on published model documentation.
        "Q1 2027" languages are technically supported by the model but not yet productized with dedicated landing pages.
      </p>
    </section>
  );
}
