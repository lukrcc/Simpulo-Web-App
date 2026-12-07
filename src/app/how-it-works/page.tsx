import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/seo/JsonLd";
import { HowItWorks } from "@/components/views/HowItWorks";
import { FAQ } from "@/config/faq";
import { LANDING_FAQ } from "@/config/landing";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing.howItWorks");
  return pageMetadata({ title: t("title"), description: t("metaDescription"), path: "/how-it-works" });
}

/** /how-it-works (CLAUDE.md "Besucher-Explore = eingeloggtes Explore"): the former start page's sections – steps, the arc, Houses open now,
 *  trust, for hosts, questions (with their FAQPage data). */
export default async function HowItWorksPage() {
  const tFaq = await getTranslations("faq.items");
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: LANDING_FAQ.map(({ role, id }) => {
      const values = FAQ[role].find((x) => x.id === id)?.values;
      return { "@type": "Question", name: tFaq(`${id}.question` as "payment.question"), acceptedAnswer: { "@type": "Answer", text: tFaq(`${id}.answer` as "payment.answer", values) } };
    }),
  };
  return (
    <>
      <JsonLd data={[faq]} />
      <HowItWorks />
    </>
  );
}
