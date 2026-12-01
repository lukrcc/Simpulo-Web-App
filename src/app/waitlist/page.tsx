import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { WaitlistPage } from "@/components/platform/WaitlistPage";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("waitlistPage");
  return pageMetadata({ title: t("title"), description: t("text"), path: "/waitlist" });
}

/** /waitlist – the public sign-up before the launch (Pre-launch only; afterwards it points to Explore). */
export default function Page() {
  return <WaitlistPage />;
}
