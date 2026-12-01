// An answer page (CLAUDE.md "Gefunden werden"): the question as H1, a short answer with the real numbers (or a placeholder), the open
// Houses behind it as plain links, a few more questions (FAQPage) and the breadcrumb – all rendered on the server, readable without
// JavaScript.
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/Container";
import { DEADLINE_HOURS, FEE_MODEL } from "@/config/policies";
import type { AnswerKind } from "@/config/answers";
import type { AnswerFacts } from "@/lib/answers";
import { guestPrice } from "@/lib/pricing";
import { breadcrumbList } from "@/lib/seo";
import { JsonLd } from "./JsonLd";
import { SeoFaq } from "./SeoFaq";

const eur = (n: number) => `€${n.toLocaleString("en")}`;

export async function AnswerPage({ kind, facts, path, city }: { kind: AnswerKind; facts: AnswerFacts; path: string; city?: { name: string; slug: string } }) {
  const t = await getTranslations("answers");
  const tSeo = await getTranslations("seo");
  const values = { city: city?.name ?? "", fee: FEE_MODEL.serviceFeePercent, hours: DEADLINE_HOURS.request };
  const title = t(`${kind}.title`, values);
  const priced = facts.min !== null && facts.max !== null;
  const answer =
    kind === "villaCost"
      ? priced
        ? t("villaCost.answer", { ...values, min: eur(facts.min!), max: eur(facts.max!) })
        : t("villaCost.answerNone", values)
      : t(`${kind}.answer`, values);
  const factsLine = facts.houses === 0 ? t("factsNone") : priced ? t("facts", { houses: facts.houses, countries: facts.countries, min: eur(facts.min!), max: eur(facts.max!) }) : t("factsNoPrice", { houses: facts.houses, countries: facts.countries });
  const faq = (["1", "2", "3"] as const).map((n) => ({ q: t(`${kind}.faq.q${n}`, values), a: t(`${kind}.faq.a${n}`, values) }));
  const crumbs = [
    { name: tSeo("breadcrumbs.home"), path: "/" },
    { name: t("breadcrumb"), path: "/answers" },
    { name: title, path },
  ];
  return (
    <Container className="explore-width pb-(--space-section) pt-(--section-gap)">
      <JsonLd data={breadcrumbList(crumbs)} />
      <nav aria-label={t("breadcrumb")} className="text-small text-muted">
        <Link href="/" className="hover:underline">
          {tSeo("breadcrumbs.home")}
        </Link>
        {" › "}
        <Link href="/answers" className="hover:underline">
          {t("breadcrumb")}
        </Link>
      </nav>
      <article className="mt-4 max-w-[720px]">
        <h1 className="text-h1 text-ink">{title}</h1>
        <p className="mt-4 text-body-lg text-ink">{answer}</p>
        {kind !== "villaCost" && <p className="mt-3 text-body text-muted">{factsLine}</p>}
      </article>
      {facts.list.length > 0 && (
        <section aria-labelledby="answer-houses" className="mt-(--space-section) max-w-[720px]">
          <h2 id="answer-houses" className="text-h2 text-ink">
            {t("housesTitle")}
          </h2>
          <ul className="mt-4 flex flex-col">
            {facts.list.map((s) => {
              const price = guestPrice(s, "EUR");
              return (
                <li key={s.id} className="flex items-baseline justify-between gap-4 border-t border-ink/10 py-3">
                  <Link href={`/house/${s.slug}`} className="min-w-0 truncate text-body font-semibold text-ink hover:underline">
                    {s.title}
                  </Link>
                  <span className="shrink-0 text-small text-muted">
                    {s.city || s.region}
                    {price && ` · ${t("perPerson", { price: eur(price.amount) })}`}
                  </span>
                </li>
              );
            })}
          </ul>
          <Link href={city ? `/co-living/${city.slug}` : "/explore"} className="mt-3 inline-block text-body font-semibold text-ink underline-offset-4 hover:underline">
            {city ? t("cityAll", { city: city.name }) : t("exploreAll")} →
          </Link>
        </section>
      )}
      <SeoFaq id="answer-faq" title={t("faqTitle")} items={faq} />
    </Container>
  );
}
