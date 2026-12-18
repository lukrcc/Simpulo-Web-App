import { tEn } from "@/lib/i18n/translate";
import { ImageResponse } from "next/og";
import { loadOgFonts } from "@/lib/ogFonts";
import { getCrew, getStayRecord } from "@/lib/data/stays";
import { OG_SIZE, OgCard, ogDates, ogCover, ogPrice } from "@/lib/ogCard";
import { openSpots } from "@/lib/utils";

export const alt = tEn("og.house.alt");
export const size = OG_SIZE;
export const contentType = "image/png";

/**
 * Share card for a House (also every friend's invite link): cover, "Hosted by {name}", title, dates · place, price pp, the host's face,
 * "2 of 6 in · 4 spots left", the wordmark. Rendered from the House as it is – it changes when the House does.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = await getStayRecord(slug);
  // Drafts never get a card of their own.
  const stay = record && record.status !== "draft" && record.status !== "draft_unclaimed" ? record : undefined;
  const crew = stay ? await getCrew(stay) : [];
  const host = stay ? crew.find((u) => u.id === stay.hostId) : undefined;
  // The crew's mosaic (CLAUDE.md "House-Titelbilder als Mosaik der Crew") – public: initials unless someone allows their photo.
  const [mosaic, fonts] = await Promise.all([stay ? ogCover(stay) : Promise.resolve(undefined), loadOgFonts()]);
  return new ImageResponse(
    stay ? (
      <OgCard
        cover={null}
        mosaic={mosaic}
        eyebrow={host ? tEn("og.house.hostedBy", { name: host.name.split(" ")[0] }) : undefined}
        title={stay.title}
        line={`${ogDates(stay.startDate, stay.endDate)} · ${stay.city || stay.region}`}
        strong={ogPrice(stay)}
        crewLine={tEn("og.house.crewLine", { in: stay.spotsFilled, total: stay.spotsTotal, spots: tEn("og.spots", { open: openSpots(stay) }) })}
      />
    ) : (
      <OgCard cover={null} title={tEn("og.brand")} line={tEn("og.tagline")} />
    ),
    { ...size, fonts },
  );
}

