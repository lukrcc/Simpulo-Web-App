import type { Metadata } from "next";
import { Suspense } from "react";
import { LaunchCockpit } from "@/components/admin/LaunchCockpit";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export const metadata: Metadata = { title: "Launch · Admin", robots: { index: false, follow: false } };

/** The admin areas render only in the browser, after the admin check (AdminFrame) – nothing to prerender for instant navigation. */
export const instant = false;

/** Admins only (the layout): the pre-launch cockpit. */
export default function AdminLaunchPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LaunchCockpit />
    </Suspense>
  );
}
