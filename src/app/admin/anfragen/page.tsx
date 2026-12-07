import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminInquiries } from "@/components/admin/AdminInquiries";

export const metadata: Metadata = { title: "Anfragen · Admin", robots: { index: false, follow: false } };

/** The admin areas render only in the browser, after the admin check (AdminFrame) – nothing to prerender for instant navigation. */
export const instant = false;

/** Admins only: the requests of crews, hosts and owners (CLAUDE.md "Admin-Postfach für Crews, Hosts und Eigentümer"). */
export default function Page() {
  return (
    <Suspense>
      <AdminInquiries />
    </Suspense>
  );
}
