import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/layout/Container";
import { STATIC_ANSWERS, VILLA_COST_PREFIX } from "@/config/answers";
import { getCities } from "@/lib/data/stays";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("answers");
  return pageMetadata({ title: t("title"), description: t("description"), path: "/answers" });
}

/** All answers (CLAUDE.md "Gefunden werden"): the fixed ones and the villa price per city. */
export default async function AnswersIndex() {
  const t = await getTranslations("answers");
  const cities = await getCities();
  return (
    <Container className="explore-width pb-(--space-section) pt-(--section-gap)">
      <h1 className="text-h1 text-ink">{t("title")}</h1>
      <p className="mt-3 max-w-[640px] text-body-lg text-muted">{t("intro")}</p>
      <ul className="mt-8 flex max-w-[720px] flex-col">
        {STATIC_ANSWERS.map((a) => (
          <li key={a.slug} className="border-t border-ink/10">
            <Link href={`/answers/${a.slug}`} className="flex min-h-12 items-center text-body-lg font-semibold text-ink hover:underline">
              {t(`${a.kind}.title`)}
            </Link>
          </li>
        ))}
        {cities.map((c) => (
          <li key={c.slug} className="border-t border-ink/10">
            <Link href={`/answers/${VILLA_COST_PREFIX}${c.slug}`} className="flex min-h-12 items-center text-body-lg text-ink hover:underline">
              {t("villaCost.title", { city: c.name })}
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
