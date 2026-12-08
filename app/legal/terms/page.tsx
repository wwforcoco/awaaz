import type { Metadata } from "next";
import { DocPage } from "@/components/DocPage";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Terms of Service — Awaaz",
  description:
    "The terms governing use of the Awaaz website and API: acceptable use, per-second billing, audio retention, intellectual property, and liability. Plain-language, no surprises.",
  path: "/legal/terms",
});

export default function TermsPage() {
  return (
    <DocPage
      kicker="Legal"
      title="Terms of Service"
      intro="These terms govern your use of the Awaaz website (awaazen.com) and, when you receive API access, the Awaaz transcription and translation API. We wrote them to be read, not skimmed past."
      updated="December 8, 2026"
    >
      <h2>1. Acceptance</h2>
      <p>
        By using this website or the API you agree to these terms. If you are accepting on behalf of
        a company, you confirm you have authority to bind it. If you do not agree, do not use the
        service. We may update these terms as the product ships new capabilities; material changes
        will be announced on this page and, for API customers, by email at least 30 days before they
        take effect.
      </p>

      <h2>2. The service</h2>
      <p>
        Awaaz provides speech-to-text transcription, speech-to-English translation, and real-time
        streaming transcription via an API, running entirely on commercially-licensed open-source
        models (NVIDIA Parakeet, NVIDIA Canary, OpenAI Whisper, Google MADLAD-400, faster-whisper).
        While the service is in rollout, features and availability may change; published per-hour
        prices at <a href="/pricing">awaazen.com/pricing</a> are the prices you pay.
      </p>

      <h2>3. Your audio and your rights</h2>
      <ul>
        <li>
          <strong>You must own or be licensed to process the audio you send.</strong> That includes
          consent from speakers where local law requires it. Do not upload audio you have no right
          to process.
        </li>
        <li>You retain all rights to your audio and to the transcripts and translations produced from it. We claim no ownership over your content.</li>
        <li>We claim no ownership over model outputs either — model licenses (MIT, Apache 2.0, CC-BY-4.0) govern the models; CC-BY-4.0 attribution requirements are satisfied in API response metadata and on our site footer.</li>
      </ul>

      <h2>4. Acceptable use</h2>
      <ul>
        <li>Do not use the service to process unlawful content, or to harm, harass, or defraud anyone.</li>
        <li>Do not attempt to reverse-engineer the service beyond what the underlying open-source model licenses explicitly permit, resell raw GPU capacity, or circumvent rate limits and billing.</li>
        <li>Do not upload audio of minors without verifiable guardian consent, and do not use the service for biometric surveillance of identifiable individuals without a lawful basis.</li>
      </ul>

      <h2>5. Billing</h2>
      <p>
        Billing is per second of audio processed, at the per-hour rates published on the pricing
        page, measured on input audio rather than wall-clock GPU time. Streaming is billed per
        connected hour. New accounts receive $5 free credit; no card is required for the first 60
        minutes. Prices may change with 30 days&apos; notice; changes never apply retroactively to
        audio already processed.
      </p>

      <h2>6. Data handling and retention</h2>
      <p>
        Audio and transcripts are stored on Cloudflare R2 for 7 days by default so you can
        re-download outputs, then automatically purged. Enterprise plans may request zero-retention
        mode, where audio is processed in memory and never persisted. Details, including
        subprocessors (RunPod for GPU processing, Cloudflare for storage and delivery), are in the{" "}
        <a href="/legal/privacy">privacy policy</a>.
      </p>

      <h2>7. Accuracy disclaimer</h2>
      <p>
        Automatic speech recognition is probabilistic. Outputs — especially for code-switched,
        noisy, or heavily accented audio — can contain errors. You are responsible for reviewing
        transcripts before relying on them in medical, legal, journalistic or compliance contexts.
        We publish per-language accuracy expectations honestly and do not warrant error-free output.
      </p>

      <h2>8. Warranties and liability</h2>
      <p>
        The service is provided &ldquo;as is&rdquo; without warranties of merchantability or fitness
        for a particular purpose, to the maximum extent permitted by law. To the extent permitted by
        applicable law, Awaaz&apos;s total liability arising from the service is limited to the
        amount you paid us in the 12 months before the claim. Nothing in these terms limits
        liability that cannot legally be limited.
      </p>

      <h2>9. Availability and termination</h2>
      <p>
        We target high availability but during rollout do not yet commit to a contractual SLA; SLAs
        will accompany committed-use enterprise plans. You may stop using the service and request
        deletion of stored data at any time. We may suspend accounts that violate these terms, with
        notice where practicable.
      </p>

      <h2>10. Governing law and contact</h2>
      <p>
        These terms are governed by the laws of Pakistan, without regard to conflict-of-law rules.
        Questions, disputes, or deletion requests: <a href={`mailto:${site.org.email}`}>{site.org.email}</a>.
      </p>
    </DocPage>
  );
}
