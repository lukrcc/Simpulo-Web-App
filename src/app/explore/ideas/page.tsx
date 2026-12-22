import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { IdeasPage } from "@/components/views/IdeasPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  return { title: t("ideas") };
}

export default function ExploreIdeasPage() {
  return <IdeasPage />;
}
