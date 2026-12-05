import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name + " — " + site.tagline,
    short_name: site.shortName,
    description: site.description,
    start_url: "/",
    display: "standalone",
    background_color: "#FAF9F6",
    theme_color: "#1A2330",
    orientation: "portrait-primary",
    categories: ["developer", "productivity", "business"],
    icons: [
      // SVG icon (public/icon.svg) — no PNG generation needed, scales to any size.
      // PNG icons can be added later alongside the actual logo/brand assets.
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    shortcuts: [
      { name: "API Docs", url: "/docs", description: "Read the API documentation" },
      { name: "Pricing", url: "/pricing", description: "Per-product pricing" },
      { name: "Free Tools", url: "/tools", description: "Free transcription calculators" },
    ],
  };
}
