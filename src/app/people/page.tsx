import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { FindPeople } from "@/components/views/FindPeople";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  return { title: t("go"), robots: PRIVATE_ROBOTS };
}

/** /people – "Find my people"'s results (CLAUDE.md "Houses aufräumen"): Groups forming and People going your way, moved here from /houses. */
export default function PeoplePage() {
  // useSearchParams (the trip from /go) under its own boundary (CLAUDE.md "Suspense für Routen-Hooks").
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FindPeople />
    </Suspense>
  );
}
