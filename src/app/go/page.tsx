import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { GoSomewhere } from "@/components/views/GoSomewhere";
import { FlowBar } from "@/components/explore/ExploreSearch";
import { SearchPageMark } from "@/components/layout/SearchPageMark";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  return { title: t("go"), robots: PRIVATE_ROBOTS };
}

export default function GoPage() {
  // useSearchParams (the answers to start from) under its own boundary (CLAUDE.md "Suspense für Routen-Hooks").
  return (
    <>
      {/* The top bar of the flows (CLAUDE.md "Obere Leiste in den Abläufen"): "Find my people" pressed in. */}
      <SearchPageMark page="go" />
      <FlowBar flow="go" />
      <Suspense fallback={<PageSkeleton />}>
        <GoSomewhere />
      </Suspense>
    </>
  );
}
