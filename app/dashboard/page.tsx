import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { DashboardView } from "@/components/DashboardView";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Awaaz Dashboard — Your API Usage",
    description: "Check your Awaaz API key usage: minutes transcribed, characters translated, and remaining quota.",
    path: "/dashboard",
  }),
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="container-7xl py-16">
          <div className="max-w-3xl">
            <span className="pill pill-accent mb-4">Customer portal</span>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)] text-pretty">
              Your usage dashboard.
            </h1>
            <p className="mt-5 text-lg text-[var(--color-muted)] leading-relaxed">
              Paste your API key to see minutes transcribed, characters translated, requests, and remaining quota for
              the current billing month. The key stays in your browser.
            </p>
          </div>
          <DashboardView />
        </div>
      </main>
      <Footer />
    </>
  );
}
