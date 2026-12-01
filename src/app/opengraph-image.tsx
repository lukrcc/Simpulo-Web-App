import { tEn } from "@/lib/i18n/translate";
import { ImageResponse } from "next/og";
import { loadOgFonts } from "@/lib/ogFonts";
import { COLORS } from "@/lib/colors";
import { OgLogo } from "@/lib/ogCard";

export const alt = tEn("og.siteTitle");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The fixed brand card (CLAUDE.md "Link-Vorschauen in beide Richtungen"): the start page and every page without its own (Houses and profiles
 * have theirs) – "Find your people." large, one line, the wordmark small. Big type, so it reads in a small WhatsApp or iMessage bubble.
 */
export default async function Image() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: "88px 96px 64px", background: COLORS.surface, color: COLORS.ink }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 112, fontWeight: 700, lineHeight: 1, letterSpacing: -4 }}>{`${tEn("share.meta.homeTitle")}.`}</div>
          <div style={{ display: "flex", marginTop: 32, fontSize: 40, lineHeight: 1.25, color: COLORS.muted, maxWidth: 900 }}>{tEn("share.meta.homeLine")}</div>
        </div>
        <OgLogo size={48} />
      </div>
    ),
    { ...size, fonts: await loadOgFonts() },
  );
}
