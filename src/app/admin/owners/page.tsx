import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminOwners } from "@/components/admin/AdminOwners";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export const metadata: Metadata = { title: "Owner · Admin", robots: { index: false, follow: false } };

/** The admin areas render only in the browser, after the admin check (AdminFrame) – nothing to prerender for instant navigation. */
export const instant = false;

/** Admins only (the layout): owner acquisition (CLAUDE.md "Owner-Akquise"). */
export default function AdminOwnersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminOwners />
    </Suspense>
  );
}
