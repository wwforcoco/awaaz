/**
 * Shared Next.js route factories for the programmatic SEO pages.
 *
 * The four cluster routes (/{transcribe,translate,speech-to-text,tools}/[slug])
 * and the four pillar routes (/{transcription-api,translation-api,speech-to-text,tools})
 * are structurally identical — they differ only in which pillar they render.
 * These factories are the single source of truth; each route file is a thin re-export.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCluster, getPillar, type Pillar, type PillarSlug } from "@/lib/keywords";
import { clusterMetadata, pillarMetadata } from "@/lib/seo";
import { ClusterPage } from "@/components/ClusterPage";
import { PillarPage } from "@/components/PillarPage";

export type RouteParams = { params: Promise<{ slug: string }> };

function resolvePillar(pillarSlug: PillarSlug): Pillar {
  const pillar = getPillar(pillarSlug);
  if (!pillar) throw new Error(`Unknown pillar slug: "${pillarSlug}"`);
  return pillar;
}

/** Route factory for cluster pages: /{transcribe,translate,...}/[slug] */
export function createClusterRoute(pillarSlug: PillarSlug) {
  const pillar = resolvePillar(pillarSlug);

  return {
    // Pre-render every cluster page at build time (SSG)
    generateStaticParams() {
      return pillar.clusters.map((c) => ({ slug: c.slug }));
    },
    // Per-page metadata (title, description, canonical, OG, Twitter)
    async generateMetadata({ params }: RouteParams): Promise<Metadata> {
      const { slug } = await params;
      const cluster = getCluster(pillar.slug, slug);
      return cluster ? clusterMetadata(cluster, pillar) : {};
    },
    async Page({ params }: RouteParams) {
      const { slug } = await params;
      const cluster = getCluster(pillar.slug, slug);
      if (!cluster) notFound();
      return <ClusterPage cluster={cluster} pillar={pillar} />;
    },
  };
}

/** Route factory for pillar pages: /{transcription-api,translation-api,...} */
export function createPillarRoute(pillarSlug: PillarSlug) {
  const pillar = resolvePillar(pillarSlug);

  return {
    metadata: pillarMetadata(pillar),
    Page() {
      return <PillarPage pillar={pillar} />;
    },
  };
}
