import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CONTACT_EMAIL } from "@/components/layout/secondaryLinks";
import { JsonLd } from "@/components/seo/JsonLd";
import { HomeEntry } from "@/components/views/HomeEntry";
import { SearchPageMark } from "@/components/layout/SearchPageMark";
import { absoluteUrl, pageMetadata, SITE_NAME } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  // The home page keeps the full site title ("Simpulo – Share a place. Find your people."), not "… · Simpulo".
  const tShare = await getTranslations("share.meta");
  // Shared outside: the fixed brand card "Find your people" (./opengraph-image.tsx).
  const share = { title: `${tShare("homeTitle")} · ${SITE_NAME}`, description: tShare("homeLine") };
  return { ...pageMetadata({ title: t("siteTitle"), description: t("siteDescription"), path: "/", share }), title: { absolute: t("siteTitle") } };
}

/** /: Explore for everyone (CLAUDE.md "Besucher-Explore = eingeloggtes Explore"); the former start page is /how-it-works. */
export default async function HomePage() {
  const t = await getTranslations("meta");
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/icons/icon-512.png"),
    email: CONTACT_EMAIL,
  };
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    description: t("siteDescription"),
    inLanguage: "en",
    // Search from a search engine or an AI answer: a place name opens Explore there (?q=, lib/exploreFilters.ts).
    potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${absoluteUrl("/houses")}?q={search_term_string}` }, "query-input": "required name=search_term_string" },
  };
  return (
    <>
      <JsonLd data={[organization, website]} />
      <SearchPageMark page="houses" />
      <HomeEntry />
    </>
  );
}
