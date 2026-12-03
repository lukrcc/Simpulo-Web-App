import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { MoneyPage } from "@/components/views/MoneyPage";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = { title: "Money", robots: PRIVATE_ROBOTS };

/** Money in one place (CLAUDE.md "Geld an einem Ort"): to pay, paid, earnings, payouts, accounts. */
export default function Money() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MoneyPage />
    </Suspense>
  );
}
