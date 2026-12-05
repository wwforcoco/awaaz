import { ImageResponse } from "next/og";

/**
 * Open Graph image — generated at build time (1200×630), served for every route.
 * Injected automatically as og:image by Next.js file conventions.
 *
 * Satori (the renderer behind ImageResponse) supports solid colors and
 * linear gradients — not radial gradients or blur filters — so the design
 * uses flat navy + accent shapes instead of glows.
 */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Awaaz — Serverless Transcription & Translation API for Urdu, Hindi, Punjabi";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 96px",
          background: "linear-gradient(135deg, #1A2330 0%, #243245 60%, #1A2330 100%)",
          color: "#FFFFFF",
          position: "relative",
        }}
      >
        {/* Accent bar — top */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 10,
            background: "#D4875A",
            display: "flex",
          }}
        />

        {/* Decorative circles (solid, no blur — Satori limitation) */}
        <div
          style={{
            position: "absolute",
            top: -120,
            right: -120,
            width: 420,
            height: 420,
            borderRadius: 9999,
            background: "rgba(212, 135, 90, 0.16)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -160,
            right: 180,
            width: 320,
            height: 320,
            borderRadius: 9999,
            background: "rgba(212, 135, 90, 0.10)",
            display: "flex",
          }}
        />

        {/* Brand row */}
        <div style={{ display: "flex", alignItems: "center", gap: 24, marginBottom: 40 }}>
          <div
            style={{
              width: 84,
              height: 84,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#D4875A",
              borderRadius: 20,
              fontSize: 44,
              fontWeight: 700,
              color: "#FFFFFF",
            }}
          >
            a
          </div>
          <div style={{ display: "flex", fontSize: 52, fontWeight: 700, color: "#FFFFFF" }}>
            awaaz
          </div>
        </div>

        {/* Headline */}
        <div
          style={{
            display: "flex",
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1.15,
            color: "#FFFFFF",
            maxWidth: 980,
          }}
        >
          Serverless Transcription &amp; Translation API
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 34,
            fontWeight: 600,
            color: "#E5A57E",
            marginTop: 18,
          }}
        >
          Urdu · Hindi · Punjabi · Bengali · Sindhi · Pashto
        </div>

        {/* Stat row */}
        <div style={{ display: "flex", gap: 56, marginTop: 52 }}>
          {[
            { stat: "$0.20/hr", label: "English bulk" },
            { stat: "1.8× cheaper", label: "than OpenAI Whisper API" },
            { stat: "450 langs", label: "translation coverage" },
            { stat: "$0 idle", label: "serverless, scale-to-zero" },
          ].map((item) => (
            <div key={item.label} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: "#FFFFFF" }}>
                {item.stat}
              </div>
              <div style={{ display: "flex", fontSize: 20, color: "rgba(255,255,255,0.65)", marginTop: 6 }}>
                {item.label}
              </div>
            </div>
          ))}
        </div>

        {/* Footer line */}
        <div
          style={{
            display: "flex",
            fontSize: 22,
            color: "rgba(255,255,255,0.5)",
            marginTop: 56,
          }}
        >
          awaazen.com — built on Parakeet TDT · Whisper · MADLAD-400 (MIT · Apache 2.0 · CC-BY-4.0)
        </div>
      </div>
    ),
    { ...size }
  );
}
