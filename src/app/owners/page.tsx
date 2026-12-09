import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OwnersPage } from "@/components/views/OwnersPage";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ownersPage");
  return pageMetadata({ title: t("metaTitle"), description: t("metaDescription"), path: "/owners" });
}

/** /owners – owners apply themselves (CLAUDE.md "Owner-Akquise"); an application lands in Admin › Owner and starts the email flow (mock). */
export default function OwnersRoute() {
  return <OwnersPage />;
}
