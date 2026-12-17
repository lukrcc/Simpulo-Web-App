import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { HousesCostsPage } from "@/components/views/MoneyPage";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = { title: "Costs", robots: PRIVATE_ROBOTS };

/** The Houses tab's costs (CLAUDE.md "Costs statt Money"): one's own open and paid shares over all Houses – filtered by House. */
export default function HousesCosts() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HousesCostsPage />
    </Suspense>
  );
}
