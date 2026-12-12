import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { CreateEntry } from "@/components/create/CreateEntry";
import { FlowBar } from "@/components/explore/ExploreSearch";
import { SearchPageMark } from "@/components/layout/SearchPageMark";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  return { title: t("createHouse") };
}

export default function CreatePage() {
  // Open a House – before the launch "Apply as a host" (config/platform.ts).
  // Its link parameters (?forContact=, ?founding=) are read in the browser – in their own Suspense boundary, so the page still prerenders.
  return (
    <>
      {/* The top bar of the flows (CLAUDE.md "Obere Leiste in den Abläufen"): "Open a House" pressed in – replaces the focus head from 744px. */}
      <SearchPageMark page="create" />
      <FlowBar flow="create" />
      <Suspense fallback={null}>
        <CreateEntry />
      </Suspense>
    </>
  );
}
