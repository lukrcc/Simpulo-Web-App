import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { HousePay } from "@/components/checkout/HousePay";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("housePay");
  return { title: t("metaTitle"), robots: PRIVATE_ROBOTS };
}

/** The mock pay screen for your share (CLAUDE.md "Mock-Bezahl-Screen") – no real Stripe. */
export default function HousePayPage({ params }: PageProps<"/house/[slug]/pay">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HousePay params={params} />
    </Suspense>
  );
}
