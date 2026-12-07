import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ListYourPlacePage } from "@/components/views/ListYourPlacePage";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("listYourPlace");
  return pageMetadata({ title: t("metaTitle"), description: t("sub"), path: "/list-your-place" });
}

/** /list-your-place – the public page for owners (CLAUDE.md "List your place"): readable without login; "Start listing" opens /places/new. */
export default function ListYourPlaceRoute() {
  return <ListYourPlacePage />;
}
