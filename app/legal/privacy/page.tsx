import type { Metadata } from "next";
import { DocPage } from "@/components/DocPage";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy — Awaaz",
  description:
    "What Awaaz collects, how your audio is processed and retained (7-day default, zero-retention option), which subprocessors touch your data (Cloudflare, RunPod), and how to exercise your rights.",
  path: "/legal/privacy",
});

export default function PrivacyPage() {
  return (
    <DocPage
      kicker="Legal"
      title="Privacy Policy"
      intro="This policy explains what data the Awaaz website and API handle, how long we keep it, and who else touches it. Short version: we collect as little as possible, audio is purged after 7 days by default, and we never sell data."
      updated="December 8, 2026"
    >
      <h2>1. Who we are</h2>
      <p>
        Awaaz (&ldquo;we&rdquo;) is a speech transcription and translation service founded in
        Karachi, Pakistan, operating awaazen.com and the Awaaz API. For any privacy question or
        request, email <a href={`mailto:${site.org.email}`}>{site.org.email}</a> — we answer these
        ourselves within 1-2 business days.
      </p>

      <h2>2. What we collect</h2>
      <ul>
        <li>
          <strong>Contact details you give us.</strong> If you email us or request early access, we
          keep your email address and the content of your message so we can reply and follow up.
        </li>
        <li>
          <strong>Operational logs.</strong> Cloudflare, our edge provider, processes standard
          request logs (IP address, user agent, requested URL) for security and abuse prevention.
          We do not run advertising cookies or cross-site trackers on this site.
        </li>
        <li>
          <strong>Account and billing data.</strong> When API accounts open: your email, an account
          identifier, and — only if you add a payment method — billing details handled by our
          payment processor. We never store full card numbers on our own systems.
        </li>
      </ul>

      <h2>3. Your audio — the important part</h2>
      <ul>
        <li>
          <strong>Processing:</strong> audio you send is transcribed or translated by our model
          stack. It is used solely to produce your output. We do not train models on customer audio
          without explicit, opt-in agreement.
        </li>
        <li>
          <strong>Retention:</strong> audio and transcripts are stored on Cloudflare R2 for 7 days
          by default so you can re-download outputs, then automatically purged. Zero-retention mode
          (in-memory processing, nothing persisted) is available on request for enterprise plans.
        </li>
        <li>
          <strong>Region:</strong> R2 storage can be pinned to your region of choice; egress from
          R2 is free, so there is no incentive for us to move your data around.
        </li>
      </ul>

      <h2>4. Subprocessors</h2>
      <p>
        Two companies process data on our behalf: <strong>Cloudflare</strong> (edge delivery, DNS,
        R2 object storage) and <strong>RunPod</strong> (serverless GPUs that run the transcription
        and translation models). Each processes data only to deliver the service. We will update
        this list — and notify API customers — before adding any subprocessor.
      </p>

      <h2>5. Your rights</h2>
      <p>
        Wherever you live, you can ask us to: confirm what data we hold about you, correct it,
        export it, or delete it. Email{" "}
        <a href={`mailto:${site.org.email}`}>{site.org.email}</a> from the address in question and
        we will act within 30 days. If you are in the EEA or UK, you additionally have the right to
        lodge a complaint with your supervisory authority; if you are in Pakistan, the Personal
        Data Protection framework applies as it comes into force.
      </p>

      <h2>6. International transfers</h2>
      <p>
        Because our infrastructure is Cloudflare (global edge) and RunPod (GPU regions), your data
        may be processed outside your home country. We keep audio storage region-pinnable precisely
        so you can control where your files rest at rest.
      </p>

      <h2>7. Changes to this policy</h2>
      <p>
        As the product ships new features (accounts, payments, dashboard), this policy will be
        updated to describe exactly what changes. Material reductions in privacy protection will be
        announced by email to API customers before taking effect.
      </p>
    </DocPage>
  );
}
