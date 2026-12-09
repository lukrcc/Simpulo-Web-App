import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PlacePage } from "@/components/places/PlacePage";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { PRIVATE_ROBOTS } from "@/lib/seo";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { withMockPlaces } from "@/lib/mock-places";

/** The tab's title is the place's name ("Villa in Canggu · Simpulo"); a host's own unlisted place keeps "Your places". */
export async function generateMetadata({ params }: PageProps<"/places/[id]">): Promise<Metadata> {
  const t = await getTranslations("houses.places");
  const { id } = await params;
  // TODO(backend): read the place from the data adapter – until then the mock places (dev and demo).
  const place = USES_MOCK_DATA ? withMockPlaces([]).places.find((p) => p.id === id) : undefined;
  return { title: place?.listing ? place.name : t("title"), robots: PRIVATE_ROBOTS };
}

/** /places/[id] – a host's own place (only its owner): its photo, details, the windows opened in it and "Open a window". Never indexed. */
export default function PlaceRoute({ params }: PageProps<"/places/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlacePage params={params} />
    </Suspense>
  );
}
