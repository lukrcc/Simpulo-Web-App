import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { QuickHouseForm } from "@/components/views/QuickHouseForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  // Personal links – never indexed.
  return { title: t("quick"), robots: { index: false, follow: false } };
}

// The token is runtime data (made in Admin › Launch).
export default function Page({ params }: PageProps<"/quick/[token]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <QuickHouseForm params={params} />
    </Suspense>
  );
}
