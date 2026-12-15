// What a Simpulo link shows outside (CLAUDE.md "Link-Vorschauen in beide Richtungen"): the words of the House and profile share cards –
// og:title, og:description – in one place, for the pages' metadata and for the dev preview tester. The pictures: the opengraph-image routes.
import { tEn } from "@/lib/i18n/translate";
import { lifestyleOf, livingOf } from "@/lib/houseModel";
import { guestPrice } from "@/lib/pricing";
import type { Stay } from "@/lib/types";

const euro = (amount: number) => new Intl.NumberFormat("en", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);

/** "Fitness House Canggu · Canggu" */
export function houseShareTitle(stay: Pick<Stay, "title" | "city" | "region">): string {
  const where = stay.city || stay.region;
  return where ? tEn("share.meta.houseTitle", { title: stay.title, place: where }) : stay.title;
}

/** "Active · 1 month · own room · ≈ €530 pp · 2 of 5 in" – the price in euros, "≈" when converted or estimated; without a price it's left out. */
export function houseShareDescription(stay: Stay): string {
  const living = livingOf(stay);
  const price = guestPrice(stay, "EUR");
  const parts = [
    tEn(`house.model.lifestyles.${lifestyleOf(stay)}.name`),
    tEn(`house.model.duration.${living.duration}`),
    tEn(`house.model.room.${living.room}`),
    ...(price ? [tEn("share.meta.price", { approx: stay.currency !== "EUR" || price.estimated ? "≈ " : "", amount: price.max ? `${euro(price.amount)}–${euro(price.max)}` : euro(price.amount) })] : []),
    tEn("share.meta.crew", { in: stay.spotsFilled, total: stay.spotsTotal }),
  ];
  return parts.join(" · ");
}

/** "Lukas · Germany · Hosts 1 House" (a host's page; guests' profiles share nothing). */
export function profileShareTitle(name: string, country: string | undefined, hosted: number): string {
  return [name, country, tEn("share.meta.hosts", { count: hosted })].filter(Boolean).join(" · ");
}
