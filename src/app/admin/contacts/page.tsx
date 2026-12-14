import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminContacts } from "@/components/admin/AdminContacts";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export const metadata: Metadata = { title: "Kontakte · Admin", robots: { index: false, follow: false } };

/** The admin areas render only in the browser, after the admin check (AdminFrame) – nothing to prerender for instant navigation. */
export const instant = false;

/** Admins only (the layout): the mini CRM – who we talk to, where, what's next (CLAUDE.md "Marketing › Kontakte"). */
export default function AdminContactsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminContacts />
    </Suspense>
  );
}
