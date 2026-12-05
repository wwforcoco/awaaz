import { pillars } from "@/lib/keywords";
import { pillarMetadata } from "@/lib/seo";
import { PillarPage } from "@/components/PillarPage";

const pillar = pillars.find((p) => p.slug === "transcription-api")!;

export const metadata = pillarMetadata(pillar);

export default function Page() {
  return <PillarPage pillar={pillar} />;
}
