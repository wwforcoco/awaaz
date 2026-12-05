import { ImageResponse } from "next/og";

/**
 * Apple touch icon — generated at build time, served at /apple-icon.
 * iOS home-screen icon for the Awaaz brand.
 */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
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
          color: "#D4875A",
          fontSize: 110,
          fontWeight: 700,
        }}
      >
        a
      </div>
    ),
    { ...size }
  );
}
