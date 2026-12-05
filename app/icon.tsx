import { ImageResponse } from "next/og";

/**
 * Dynamic favicon — generated at build time, served at /icon for every route.
 * Replaces the scaffolded Next.js-logo favicon.ico with the Awaaz brand mark.
 */
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1A2330",
          borderRadius: 7,
          border: "2px solid #D4875A",
          color: "#D4875A",
          fontSize: 20,
          fontWeight: 700,
        }}
      >
        a
      </div>
    ),
    { ...size }
  );
}
