import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { HouseAreaPage } from "@/components/views/StayDetail";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  return { title: t("manageHouse"), robots: PRIVATE_ROBOTS };
}

/** Old links (CLAUDE.md "Manage-Seite entfernt"): the House page with the same id, at the section ?focus= meant. */
export default function OldManagePage({ params }: PageProps<"/manage/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HouseAreaPage params={params} />
    </Suspense>
  );
}
