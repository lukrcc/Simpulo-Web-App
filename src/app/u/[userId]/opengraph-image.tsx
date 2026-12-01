import { tEn } from "@/lib/i18n/translate";
import { getTranslations } from "next-intl/server";
import { ImageResponse } from "next/og";
import { OgLogo } from "@/lib/ogCard";
import { publicName } from "@/config/privacy";
import { publicProfileMeta, userByProfileId } from "@/lib/privacy";
import { loadOgFonts } from "@/lib/ogFonts";
import { getHouses, getUsers } from "@/lib/data";
import { COLORS } from "@/lib/colors";

export const alt = tEn("og.brand");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PAGE = COLORS.bg;
const INK = COLORS.ink;

/**
 * Photo as a data URI – null when it's missing or unreachable, so the card shows a solid block. Local files
 * (/mock/…) are read from public/ and turned into JPEG, since the image renderer doesn't take WebP.
 */
async function loadPhoto(url: string | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    if (url.startsWith("/")) {
      const { readFile } = await import("node:fs/promises");
      const { default: sharp } = await import("sharp");
      const file = await readFile(`${process.cwd()}/public${url}`);
      return `data:image/jpeg;base64,${(await sharp(file).jpeg({ quality: 85 }).toBuffer()).toString("base64")}`;
    }
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return null;
    const data = Buffer.from(await res.arrayBuffer()).toString("base64");
    return `data:${type};base64,${data}`;
  } catch {
    return null;
  }
}

/** Share card for a host's page: photo on the left half, first name and the number of Houses hosted on the right. A guest: the plain card. */
export default async function Image({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const t = await getTranslations({ locale: "en", namespace: "states.og" });
  const found = userByProfileId(getUsers().filter((u) => !u.deletedAt), userId);
  // Only a host's page shares anything (lib/privacy.ts): a guest's profile shows no name and no photo – just the wordmark.
  const open = found ? publicProfileMeta(found, getHouses()).host : false;
  const user = open ? found : undefined;
  const hosted = user && open ? getHouses().filter((s) => s.hostId === user.id && s.status !== "draft" && s.status !== "draft_unclaimed").length : 0;
  const [photo, fonts] = await Promise.all([loadPhoto(open ? user?.photos[0] : undefined), loadOgFonts()]);

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: PAGE, color: INK }}>
        <div style={{ display: "flex", width: 600, height: 630, background: COLORS.line }}>
          {photo && (
            <img src={photo} alt="" width={600} height={630} style={{ width: 600, height: 630, objectFit: "cover" }} />
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: 600, height: 630, padding: "64px 56px 48px" }}>
          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "center" }}>
            <div style={{ display: "flex", fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
              {user ? publicName(user, null) : tEn("og.brand")}
            </div>
            {user && open && (
              <div style={{ display: "flex", marginTop: 20, fontSize: 30, color: COLORS.muted }}>{t("hosted", { count: hosted })}</div>
            )}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <OgLogo size={44} />
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
