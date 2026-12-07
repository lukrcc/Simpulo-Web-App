import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExploreSkeleton } from "@/components/skeletons/ExploreSkeleton";
import { ExploreFeed } from "@/components/views/ExploreFeed";
import { FOOTER_PLACE_PAGES } from "@/config/footer";
import { placeByName } from "@/lib/data/places";
import { pageMetadata } from "@/lib/seo";

/** The footer's place pages (CLAUDE.md "Footer unter Explore + SEO"): /bali, /bangkok … – only these; every other top-level path is a 404. */
export function generateStaticParams() {
  return FOOTER_PLACE_PAGES.map((p) => ({ place: p.slug }));
}

const pageOf = (slug: string) => FOOTER_PLACE_PAGES.find((p) => p.slug === slug);

export async function generateMetadata({ params }: PageProps<"/[place]">): Promise<Metadata> {
  const { place: slug } = await params;
  const page = pageOf(slug);
  if (!page) return {};
  const t = await getTranslations("seo.placePage");
  return pageMetadata({ title: t("title", { place: page.name }), description: t("description", { place: page.name }), path: `/${page.slug}` });
}

/** "Houses in Bali": Explore filtered to the place (the same feed), its own heading. */
export default function PlacePage({ params }: PageProps<"/[place]">) {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <PlaceFeed params={params} />
    </Suspense>
  );
}

async function PlaceFeed({ params }: { params: PageProps<"/[place]">["params"] }) {
  const { place: slug } = await params;
  const page = pageOf(slug);
  const place = page ? placeByName(page.name) : null;
  if (!page || !place) notFound();
  const t = await getTranslations("seo.placePage");
  return <ExploreFeed scope={{ placeId: place.id, title: t("title", { place: page.name }) }} />;
}
