import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MockDelay } from "@/components/MockDelay";
import { JsonLd } from "@/components/seo/JsonLd";
import { HouseSkeleton } from "@/components/skeletons/HouseSkeleton";
import { StayDetail } from "@/components/views/StayDetail";
import { citySlugOf, countryOf, getPublicStays, getStayRecord, getUser, isPublicStay, PLACEHOLDER_PARAM } from "@/lib/data/stays";
import { absoluteUrl, breadcrumbList, pageMetadata } from "@/lib/seo";
import { isPrivateHouse } from "@/lib/houseModel";
import { houseShareDescription, houseShareTitle } from "@/lib/shareMeta";
import type { Stay } from "@/lib/types";
import { firstName, firstSentence, openSpots } from "@/lib/utils";
import { guestPrice } from "@/lib/pricing";

const isDraft = (stay: Stay) => stay.status === "draft" || stay.status === "draft_unclaimed";

/** Every public House is prerendered; Houses opened in the browser (mock) render on request. */
export async function generateStaticParams() {
  const params: { slug: string }[] = (await getPublicStays()).map((stay) => ({ slug: stay.slug }));
  return params.length > 0 ? params : [{ slug: PLACEHOLDER_PARAM }];
}

/**
 * Title, hook sentence and canonical for public Houses; the image comes from ./opengraph-image.tsx. Closed Houses
 * and slugs the server doesn't know (opened in the browser, mock only) render but stay out of the index.
 */
export async function generateMetadata({ params }: PageProps<"/house/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const stay = await getStayRecord(slug);
  // A private House (invite link only, CLAUDE.md "Beitritts-Modus pro House"): never in the index, no title or sentence of its own.
  if (!stay || !isPublicStay(stay) || isPrivateHouse(stay)) {
    const t = await getTranslations("meta.pages");
    return { title: t("house"), robots: { index: false, follow: true } };
  }
  const t = await getTranslations("seo.house");
  return pageMetadata({
    title: stay.city ? t("title", { title: stay.title, city: stay.city }) : stay.title,
    description: firstSentence(stay.lookingForText) || firstSentence(stay.whyText),
    path: `/house/${stay.slug}`,
    image: { url: `/house/${stay.slug}/opengraph-image`, alt: t("imageAlt", { title: stay.title }) },
    // Outside (WhatsApp, iMessage, Slack …): "{Title} · {Place}" and "{Lifestyle} · 1 month · own room · ≈ €X pp · x of y in" (lib/shareMeta.ts).
    share: { title: houseShareTitle(stay), description: houseShareDescription(stay) },
  });
}

// params are read inside the boundary (prerendered for every public House, so the fallback only shows for slugs
// opened in the browser).
export default function HousePage({ params }: PageProps<"/house/[slug]">) {
  return (
    <Suspense fallback={<HouseSkeleton />}>
      <House params={params} />
    </Suspense>
  );
}

async function House({ params }: { params: PageProps<"/house/[slug]">["params"] }) {
  const { slug } = await params;
  const stay = await getStayRecord(slug);
  // Drafts (and Houses still waiting to be claimed) don't exist for the public.
  if (stay && isDraft(stay)) notFound();

  return (
    <>
      {stay && isPublicStay(stay) && !isPrivateHouse(stay) && <HouseStructuredData stay={stay} />}
      <MockDelay ms={400} fallback={<HouseSkeleton />}>
        <StayDetail params={params} />
      </MockDelay>
    </>
  );
}

/**
 * schema.org (CLAUDE.md "Gefunden werden"): the House as an Accommodation (its place, the rooms, the host) and an Offer for it – the price
 * from (per person, with the service fee, in the House's currency), the time (availability from–to) and whether a spot is free – plus the
 * breadcrumb Home › City › House.
 */
async function HouseStructuredData({ stay }: { stay: Stay }) {
  const t = await getTranslations("seo");
  const host = await getUser(stay.hostId);
  const url = absoluteUrl(`/house/${stay.slug}`);
  const price = guestPrice(stay);
  const free = openSpots(stay);
  const accommodation = {
    "@context": "https://schema.org",
    "@type": "Accommodation",
    "@id": `${url}#accommodation`,
    name: stay.title,
    description: firstSentence(stay.whyText) || firstSentence(stay.lookingForText) || stay.hostNote || undefined,
    url,
    image: `${url}/opengraph-image`,
    occupancy: { "@type": "QuantitativeValue", maxValue: stay.spotsTotal },
    ...(stay.space?.bedrooms !== undefined && { numberOfRooms: stay.space.bedrooms }),
    address: { "@type": "PostalAddress", addressLocality: stay.city || undefined, addressRegion: stay.region, addressCountry: countryOf(stay) },
    ...(host && { provider: { "@type": "Person", name: firstName(host) } }),
  };
  const offer = {
    "@context": "https://schema.org",
    "@type": "Offer",
    url,
    itemOffered: { "@id": `${url}#accommodation` },
    ...(price && {
      priceCurrency: stay.currency,
      price: price.amount,
      priceSpecification: { "@type": "UnitPriceSpecification", price: price.amount, priceCurrency: stay.currency, unitText: "per person", ...(price.cap && { maxPrice: price.cap }) },
    }),
    availability: free === 0 ? "https://schema.org/SoldOut" : free === 1 ? "https://schema.org/LimitedAvailability" : "https://schema.org/InStock",
    availabilityStarts: stay.startDate,
    availabilityEnds: stay.endDate,
    validThrough: stay.startDate,
  };
  const crumbs = [
    { name: t("breadcrumbs.home"), path: "/" },
    ...(stay.city ? [{ name: t("city.h1", { city: stay.city }), path: `/co-living/${citySlugOf(stay)}` }] : []),
    { name: stay.title, path: `/house/${stay.slug}` },
  ];
  return <JsonLd data={[accommodation, offer, breadcrumbList(crumbs)]} />;
}
