import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFees } from "@/components/admin/AdminFees";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export const metadata: Metadata = { title: "Gebühren · Admin", robots: { index: false, follow: false } };

/** The admin areas render only in the browser, after the admin check (AdminFrame) – nothing to prerender for instant navigation. */
export const instant = false;

/** Admins only (the layout): Simpulo's fees – the ground rule, providers and users now and later, the open points (CLAUDE.md "Admin › Gebühren"). */
export default function AdminFeesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminFees />
    </Suspense>
  );
}
