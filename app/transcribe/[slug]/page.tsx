
import { pillars, getCluster } from "@/lib/keywords";
import { notFound } from "next/navigation";
import { clusterMetadata } from "@/lib/seo";
import { ClusterPage } from "@/components/ClusterPage";

const pillar = pillars.find((p) => p.slug === "transcription-api")!;

// Pre-render all transcription cluster pages at build time (SSG)
export function generateStaticParams() {
  return pillar.clusters.map((c) => ({ slug: c.slug }));
}

// Per-page metadata (title, description, canonical, OG, Twitter)
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cluster = getCluster(pillar.slug, slug);
  return cluster ? clusterMetadata(cluster, pillar) : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cluster = getCluster(pillar.slug, slug);
  if (!cluster) notFound();
  return <ClusterPage cluster={cluster} pillar={pillar} />;
}
