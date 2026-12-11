import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { HousePayDone } from "@/components/checkout/HousePay";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("housePay");
  return { title: t("doneTitle"), robots: PRIVATE_ROBOTS };
}

/** After the mock payment: the confirmation, "Status: Paid" (CLAUDE.md "Mock-Bezahl-Screen"). */
export default function HousePayDonePage({ params }: PageProps<"/house/[slug]/pay/done">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HousePayDone params={params} />
    </Suspense>
  );
}
