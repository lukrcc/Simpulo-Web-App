import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AnswerPage } from "@/components/seo/AnswerPage";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { STATIC_ANSWERS, VILLA_COST_PREFIX, type AnswerKind } from "@/config/answers";
import { answerFacts } from "@/lib/answers";
import { getCities, getPublicStays, PLACEHOLDER_PARAM } from "@/lib/data/stays";
import { pageMetadata } from "@/lib/seo";

/** The answer behind a slug: a fixed one, or "shared-villa-cost-in-{city}" for a city with Houses. */
async function answerOf(slug: string): Promise<{ kind: AnswerKind; city?: { name: string; slug: string } } | null> {
  const fixed = STATIC_ANSWERS.find((a) => a.slug === slug);
  if (fixed) return { kind: fixed.kind };
  if (!slug.startsWith(VILLA_COST_PREFIX)) return null;
  const city = (await getCities()).find((c) => c.slug === slug.slice(VILLA_COST_PREFIX.length));
  return city ? { kind: "villaCost", city: { name: city.name, slug: city.slug } } : null;
}

/** The fixed answers and one villa answer per city with Houses. */
export async function generateStaticParams() {
  const params = [...STATIC_ANSWERS.map((a) => ({ slug: a.slug })), ...(await getCities()).map((c) => ({ slug: `${VILLA_COST_PREFIX}${c.slug}` }))];
  return params.length > 0 ? params : [{ slug: PLACEHOLDER_PARAM }];
}

export async function generateMetadata({ params }: PageProps<"/answers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const answer = await answerOf(slug);
  if (!answer) return {};
  const t = await getTranslations("answers");
  const facts = answerFacts(await getPublicStays(), answer.city?.slug);
  const values = { city: answer.city?.name ?? "" };
  return pageMetadata({
    title: t(`${answer.kind}.title`, values),
    description: t(`${answer.kind}.description`, values),
    path: `/answers/${slug}`,
    // Below the minimum of content: the page works, but stays out of the index.
    noindex: !facts.indexable,
  });
}

/** An answer page (CLAUDE.md "Gefunden werden"): the template with real numbers. */
export default function AnswerRoute({ params }: PageProps<"/answers/[slug]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AnswerContent params={params} />
    </Suspense>
  );
}

async function AnswerContent({ params }: { params: PageProps<"/answers/[slug]">["params"] }) {
  const { slug } = await params;
  const answer = await answerOf(slug);
  if (!answer) notFound();
  const facts = answerFacts(await getPublicStays(), answer.city?.slug);
  return <AnswerPage kind={answer.kind} facts={facts} path={`/answers/${slug}`} city={answer.city} />;
}
