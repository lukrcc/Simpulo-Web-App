import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PeopleBar } from "@/components/explore/ExploreSearch";
import { SearchPageMark } from "@/components/layout/SearchPageMark";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { YouPage } from "@/components/views/YouPage";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  // "You · Simpulo" (CLAUDE.md "You-Tab"). Logged-in area: never indexed.
  return { title: t("you"), robots: PRIVATE_ROBOTS };
}

/** /you – Manage and Network in one (CLAUDE.md "You-Tab"); /manage and /network lead here. */
export default function YouRoute() {
  // useSearchParams (a trip from /go) under its own boundary (CLAUDE.md "Suspense für Routen-Hooks").
  return (
    <>
      <SearchPageMark page="people" />
      <PeopleBar />
      <Suspense fallback={<PageSkeleton />}>
        <YouPage />
      </Suspense>
    </>
  );
}
