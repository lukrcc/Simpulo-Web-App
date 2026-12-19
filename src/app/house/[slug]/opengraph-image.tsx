import { tEn } from "@/lib/i18n/translate";
import { ImageResponse } from "next/og";
import { loadOgFonts } from "@/lib/ogFonts";
import { getCrew, getStayRecord } from "@/lib/data/stays";
import { OG_SIZE, OgCard, loadOgImage, ogCover, ogPrice } from "@/lib/ogCard";
import { openSpots } from "@/lib/utils";
import { photoPublic } from "@/config/privacy";

export const alt = tEn("og.house.alt");
export const size = OG_SIZE;
export const contentType = "image/png";

/**
 * Share card for a House (also every friend's invite link; CLAUDE.md "Marketing-Maschine"): cover, "Hosted by {name}", title, "N of M spots
 * left · place · month", price pp, the crew's faces – only people whose photo may show logged out (photoPublic: "Show my photo only to
 * signed-in members" off) –, the wordmark. Rendered from the House as it is – it changes when the House does.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = await getStayRecord(slug);
  // Drafts never get a card of their own.
  const stay = record && record.status !== "draft" && record.status !== "draft_unclaimed" ? record : undefined;
  const crew = stay ? await getCrew(stay) : [];
  const host = stay ? crew.find((u) => u.id === stay.hostId) : undefined;
  // The crew's mosaic (CLAUDE.md "House-Titelbilder als Mosaik der Crew") – public: initials unless someone allows their photo.
  const publicFaces = crew.filter((u) => u.photos[0] && photoPublic(u)).slice(0, 5);
  const [mosaic, fonts, ...faces] = await Promise.all([stay ? ogCover(stay) : Promise.resolve(undefined), loadOgFonts(), ...publicFaces.map((u) => loadOgImage(u.photos[0], 96))]);
  const month = stay ? new Date(`${stay.startDate}T00:00:00Z`).toLocaleDateString("en", { month: "long", timeZone: "UTC" }) : "";
  return new ImageResponse(
    stay ? (
      <OgCard
        cover={null}
        mosaic={mosaic}
        eyebrow={host ? tEn("og.house.hostedBy", { name: host.name.split(" ")[0] }) : undefined}
        title={stay.title}
        line={tEn("og.house.spotsLine", { open: openSpots(stay), total: stay.spotsTotal, place: stay.city || stay.region, month })}
        strong={ogPrice(stay)}
        faces={faces.filter((f): f is string => Boolean(f))}
      />
    ) : (
      <OgCard cover={null} title={tEn("og.brand")} line={tEn("og.tagline")} />
    ),
    { ...size, fonts },
  );
}

