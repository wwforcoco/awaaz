import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AdminView } from "@/components/AdminView";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Awaaz Admin — Customer Keys & Usage",
    description: "Back office: create, list, and revoke customer API keys, see emails and usage.",
    path: "/admin",
  }),
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="container-7xl py-16">
          <div className="max-w-3xl">
            <span className="pill pill-accent mb-4">Back office</span>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)] text-pretty">
              Admin — customers, keys &amp; usage.
            </h1>
            <p className="mt-5 text-lg text-[var(--color-muted)] leading-relaxed">
              Unlock with your admin key. Create customer keys, see every customer&apos;s email and live usage, revoke
              access instantly.
            </p>
          </div>
          <AdminView />
        </div>
      </main>
      <Footer />
    </>
  );
}
