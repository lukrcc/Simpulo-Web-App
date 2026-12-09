import type { Metadata } from "next";
import { Suspense } from "react";
import { PrelaunchBoard } from "@/components/admin/PrelaunchBoard";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export const metadata: Metadata = { title: "Pre-Launch · Admin", robots: { index: false, follow: false } };

/** The admin areas render only in the browser, after the admin check (AdminFrame) – nothing to prerender for instant navigation. */
export const instant = false;

/** Admins only (the layout): the steering board until the launch (CLAUDE.md "Admin › Pre-Launch"). */
export default function AdminPrelaunchPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PrelaunchBoard />
    </Suspense>
  );
}
