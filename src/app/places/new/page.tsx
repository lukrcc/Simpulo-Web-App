import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PLACES_OWNER } from "@/lib/placesOwner";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { ListPlace } from "@/components/places/ListPlace";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("listPlace");
  return { title: t("metaTitle"), robots: PRIVATE_ROBOTS };
}

/** /places/new – "List your place" (CLAUDE.md "Simpulo Places"); ?edit=<place> edits a listing. Signed in only, never indexed. */
export default async function ListPlaceRoute() {
  // Behind its flag (CLAUDE.md "Eigentümer-Bereich – Grundgerüst").
  if (!PLACES_OWNER) notFound();
  const t = await getTranslations("listPlace");
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RequireLogin title={t("loginTitle")} reason="listPlace">
        <ListPlace />
      </RequireLogin>
    </Suspense>
  );
}
