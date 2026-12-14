import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminExploreCuration } from "@/components/admin/AdminExploreCuration";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export const metadata: Metadata = { title: "Explore-Kuration · Admin", robots: { index: false, follow: false } };

/** The admin areas render only in the browser, after the admin check (AdminFrame) – nothing to prerender for instant navigation. */
export const instant = false;

/** Admins only (the layout): what shows where on Explore – the Spotlight and the rows (CLAUDE.md "Explore-Kuration"). */
export default function AdminExplorePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminExploreCuration />
    </Suspense>
  );
}
