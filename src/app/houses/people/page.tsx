import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { HousesPeoplePage } from "@/components/views/YouPage";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = { title: "Your people", robots: PRIVATE_ROBOTS };

/** Everyone in your network, with a search (CLAUDE.md "You-Tab → Houses"). */
export default function HousesPeople() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HousesPeoplePage />
    </Suspense>
  );
}
