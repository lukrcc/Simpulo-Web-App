import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminMarket } from "@/components/admin/AdminMarket";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export const metadata: Metadata = { title: "Markt · Admin", robots: { index: false, follow: false } };

/** The admin areas render only in the browser, after the admin check (AdminFrame) – nothing to prerender for instant navigation. */
export const instant = false;

/** Admins only (the layout): the market sizing – staircase, year-1 goal, scenarios, regions, cities (lib/data/market.ts). */
export default function AdminMarketPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminMarket />
    </Suspense>
  );
}
