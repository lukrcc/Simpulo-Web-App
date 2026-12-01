import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { FoundingInvite } from "@/components/views/FoundingInvite";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  // Personal links – never indexed.
  return { title: t("founding"), robots: { index: false, follow: false } };
}

// The token is runtime data (made in Admin › Launch).
export default function Page({ params }: PageProps<"/founding/[token]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FoundingInvite params={params} />
    </Suspense>
  );
}
