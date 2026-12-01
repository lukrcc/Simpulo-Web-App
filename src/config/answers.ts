// Answer pages (CLAUDE.md "Gefunden werden"): short, factual answers to what people ask search engines and AI assistants – built from
// templates with real numbers (open Houses, the price range), placeholders where there's nothing yet, indexed only from a minimum of
// content. Structure only; the words in en.ts `answers.*`.

export type AnswerKind = "whatIsColiving" | "withoutApplication" | "villaCost";

/** The fixed answers; the city ones are `shared-villa-cost-in-{city}`. */
export const STATIC_ANSWERS: readonly { slug: string; kind: Exclude<AnswerKind, "villaCost"> }[] = [
  { slug: "what-is-coliving", kind: "whatIsColiving" },
  { slug: "coliving-without-application", kind: "withoutApplication" },
];

export const VILLA_COST_PREFIX = "shared-villa-cost-in-";

/** Indexed from this many open Houses behind the answer (the general ones: on the whole site; a city's: in the city). */
export const ANSWER_MIN_HOUSES = 3;

/** How many Houses an answer lists. */
export const ANSWER_HOUSES = 6;
