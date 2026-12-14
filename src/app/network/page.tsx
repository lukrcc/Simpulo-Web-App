import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PeopleHub } from "@/components/views/PeopleHub";
import { PeopleBar } from "@/components/explore/ExploreSearch";
import { SearchPageMark } from "@/components/layout/SearchPageMark";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  return { title: t("people"), robots: PRIVATE_ROBOTS };
}

/** /network – the Network tab (formerly /people) (CLAUDE.md "People-Tab"): Your people · Going soon · Suggested for you. With a trip from /go in the address it
 *  shows Find my people's results instead (CLAUDE.md "Houses aufräumen"). */
export default function NetworkPage() {
  // useSearchParams (the trip from /go) under its own boundary (CLAUDE.md "Suspense für Routen-Hooks").
  return (
    <>
      <SearchPageMark page="people" />
      <PeopleBar />
      <Suspense fallback={<PageSkeleton />}>
        <PeopleHub />
      </Suspense>
    </>
  );
}
