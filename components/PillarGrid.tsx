import Link from "next/link";
import { pillars, allClusters, type Cluster } from "@/lib/keywords";
import { clusterUrl } from "@/lib/seo";

/**
 * PillarGrid — displays the 4 content pillars with their top clusters.
 * Heavy internal linking = SEO link equity flows from homepage to clusters.
 */
export function PillarGrid() {
  return (
    <section id="products" className="container-7xl py-20">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <span className="pill pill-accent mb-4">Topic cluster map</span>
        <h2 className="text-3xl sm:text-4xl font-bold">
          One API, four product lines, {allClusters.length} SEO-targeted pages
        </h2>
        <p className="mt-4 text-[var(--color-muted)]">
          Each pillar below is a content cluster: a broad keyword with dozens of long-tail cluster pages underneath.
          Every cluster links back to its pillar — internal-link equity flows up, search traffic flows down.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {pillars.map((pillar) => (
          <div key={pillar.slug} className="card">
            <div className="flex items-start justify-between mb-3">
              <div>
                <Link
                  href={`/${pillar.slug}`}
                  className="text-xl font-bold hover:text-[var(--color-accent)]"
                >
                  {pillar.keyword}
                </Link>
                <p className="text-sm text-[var(--color-muted)] mt-1">
                  {pillar.clusters.length} cluster pages · pillar
                </p>
              </div>
              <span className="pill pill-accent">
                {pillar.clusters.length} pages
              </span>
            </div>

            <p className="text-sm text-[var(--color-ink-2)] mb-4 leading-relaxed">
              {pillar.description}
            </p>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
              {pillar.clusters.slice(0, 6).map((cluster: Cluster) => (
                <li key={cluster.slug}>
                  <Link
                    href={clusterUrl(cluster, pillar)}
                    className="text-sm text-[var(--color-accent-2)] hover:text-[var(--color-accent)] hover:underline"
                  >
                    {cluster.keyword}
                  </Link>
                </li>
              ))}
              {pillar.clusters.length > 6 && (
                <li className="text-sm text-[var(--color-muted)]">
                  + {pillar.clusters.length - 6} more
                </li>
              )}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
