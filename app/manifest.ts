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
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "API Docs", url: "/docs", description: "Read the API documentation" },
      { name: "Pricing", url: "/pricing", description: "Per-product pricing" },
      { name: "Free Tools", url: "/tools", description: "Free transcription calculators" },
    ],
  };
}
