// The numbers behind the answer pages (CLAUDE.md "Gefunden werden"): open Houses, countries, the price range per person (with the service
// fee, in euros), for the whole site or one city. Pure – the pages pass the public Houses in.
import { ANSWER_HOUSES, ANSWER_MIN_HOUSES } from "@/config/answers";
import { citySlugOf } from "@/lib/data/stays";
import { isListedStay } from "@/lib/launch";
import { guestPrice } from "@/lib/pricing";
import type { Stay } from "@/lib/types";

export interface AnswerFacts {
  houses: number;
  countries: number;
  /** Per person, EUR, rounded to tens; null without a price */
  min: number | null;
  max: number | null;
  /** Houses with a whole place (a villa or house) among them */
  villas: number;
  list: Stay[];
  indexable: boolean;
}

const VILLA_TYPES = /villa|house|finca|chalet|cabin/i;
const tens = (n: number) => Math.round(n / 10) * 10;

export function answerFacts(stays: readonly Stay[], citySlug?: string): AnswerFacts {
  const open = stays.filter((s) => isListedStay(s) && !s.isExample && (!citySlug || citySlugOf(s) === citySlug));
  const prices = open.flatMap((s) => {
    const p = guestPrice(s, "EUR");
    return p ? [p.amount] : [];
  });
  return {
    houses: open.length,
    countries: new Set(open.map((s) => s.region.split(",").at(-1)?.trim())).size,
    min: prices.length ? tens(Math.min(...prices)) : null,
    max: prices.length ? tens(Math.max(...prices)) : null,
    villas: open.filter((s) => VILLA_TYPES.test(s.accommodationType ?? "")).length,
    list: open.slice(0, ANSWER_HOUSES),
    indexable: open.length >= ANSWER_MIN_HOUSES,
  };
}
