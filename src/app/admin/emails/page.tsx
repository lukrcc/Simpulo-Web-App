import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminEmails } from "@/components/admin/AdminEmails";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export const metadata: Metadata = { title: "E-Mails · Admin", robots: { index: false, follow: false } };

/** The admin areas render only in the browser, after the admin check (AdminFrame) – nothing to prerender for instant navigation. */
export const instant = false;

/** Admins only (the layout): the emails as an overview, no sending (CLAUDE.md "Admin › E-Mails"). */
export default function AdminEmailsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminEmails />
    </Suspense>
  );
}
