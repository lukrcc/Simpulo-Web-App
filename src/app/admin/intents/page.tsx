import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminIntents } from "@/components/admin/AdminIntents";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export const metadata: Metadata = { title: "Intents · Admin", robots: { index: false, follow: false } };

/** The admin areas render only in the browser, after the admin check (AdminFrame) – nothing to prerender for instant navigation. */
export const instant = false;

/** Admins only (the layout): the concierge matching of intents (CLAUDE.md "Admin › Intents"). */
export default function AdminIntentsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminIntents />
    </Suspense>
  );
}
