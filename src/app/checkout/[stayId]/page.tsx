import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CheckoutRedirect } from "@/components/checkout/Checkout";
import { getPublicStays, PLACEHOLDER_PARAM } from "@/lib/data/stays";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateStaticParams() {
  const params: { stayId: string }[] = (await getPublicStays()).map((stay) => ({ stayId: stay.id }));
  return params.length > 0 ? params : [{ stayId: PLACEHOLDER_PARAM }];
}

/** Private: never indexed. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  return { title: t("checkout"), robots: PRIVATE_ROBOTS };
}

/** /checkout/[stayId] – leads to the House page with the move-in sheet open (CLAUDE.md "Move-in-Blatt"). */
export default function CheckoutRoute({ params }: PageProps<"/checkout/[stayId]">) {
  return (
    <Suspense fallback={null}>
      <CheckoutRedirect params={params} />
    </Suspense>
  );
}
