import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { EmailUnsubscribe } from "@/components/settings/EmailUnsubscribe";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("unsubscribe");
  return pageMetadata({ title: t("title"), description: t("always"), path: "/unsubscribe", noindex: true });
}

/** /unsubscribe?kind=lifecycle|news – the link in every tip and news email (an account; the waitlist has /waitlist/unsubscribe). */
export default function Page() {
  return (
    <Suspense>
      <EmailUnsubscribe />
    </Suspense>
  );
}
