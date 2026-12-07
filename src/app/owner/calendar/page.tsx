import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { OwnerCalendar } from "@/components/owner/OwnerPages";
import { PageSkeleton } from "@/components/ui/PageSkeleton";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("owner");
  return { title: t("calendar.title") };
}

/** /owner/calendar – Owner view › Calendar (CLAUDE.md "Besitzer-Ansicht"). Signed in only. */
export default async function OwnerCalendarRoute() {
  const t = await getTranslations("owner");
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RequireLogin title={t("loginTitle")}>
        <OwnerCalendar />
      </RequireLogin>
    </Suspense>
  );
}
