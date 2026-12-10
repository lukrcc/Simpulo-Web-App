import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MockDelay } from "@/components/MockDelay";
import { PlacesView } from "@/components/places/PlacesView";
import { SearchPageMark } from "@/components/layout/SearchPageMark";
import { ExploreSkeleton } from "@/components/skeletons/ExploreSkeleton";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("simpuloPlaces");
  return pageMetadata({ title: t("title"), description: t("intro"), path: "/places" });
}

/** /places – the Places tab (CLAUDE.md "Navigation neu – Houses & Places in der Tab-Leiste"): Places waiting for a crew, the header's search. */
export default function PlacesRoute() {
  return (
    <>
      <SearchPageMark page="places" />
      <MockDelay ms={400} fallback={<ExploreSkeleton />}>
        <PlacesView />
      </MockDelay>
    </>
  );
}
