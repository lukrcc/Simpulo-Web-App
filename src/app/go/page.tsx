import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GoSomewhere } from "@/components/views/GoSomewhere";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  return { title: t("go"), robots: PRIVATE_ROBOTS };
}

export default function GoPage() {
  return <GoSomewhere />;
}
