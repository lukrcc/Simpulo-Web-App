import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SearchConfirmPage } from "@/components/explore/SearchConfirm";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("explore.waiting.confirm");
  return pageMetadata({ title: t("title"), description: t("text"), path: "/search/confirm", noindex: true });
}

/** /search/confirm?token= – the double opt-in of "Tell me when one opens" without an account. Never indexed. */
export default function Page() {
  return <SearchConfirmPage />;
}
