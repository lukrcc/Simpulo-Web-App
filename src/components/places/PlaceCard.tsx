"use client";

// A Simpulo Place as a card (CLAUDE.md "Places für Nutzer", "Navigation neu – Houses & Places" › Place-Karte): people first – the frame of
// Explore's House card (notched, 4:5, the photo's darkening, the heart, the hover), but the notch holds the room it has: n empty dashed circles
// (at most 5, then "+n") and "Room for n" – no owner. One photo (no carousel), the whole card a link to the place's page (its large gallery and
// "Start a House here →"). At the foot three lines: the name · "<area> · <free months>" · "~€x pp / month" (the month's rent ÷ n × the guests'
// service fee, in the viewer's currency). No button, no price per night.
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { CARD_SIZES, CardStatusChip, shadeOf } from "@/components/HouseCard";
import { useMonthName } from "@/components/explore/SearchFields";
import { CardTab } from "@/components/ui/CardTab";
import { cardTitle, houseCardTextShadow } from "@/components/ui/glass";
import { Img } from "@/components/ui/Img";
import { useNotchClip } from "@/components/ui/notch";
import { SaveButton } from "@/components/ui/SaveButton";
import { FEE_MODEL } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { convert, isCurrency } from "@/lib/currency";
import { availableMonthsOf, placeLocation, roomsOf } from "@/lib/simpuloPlaces";
import type { Place } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { cn } from "@/lib/utils";

/** A price a month in the viewer's currency, rounded to a calm figure. */
export function usePlacePrice() {
  const viewer = usePreferredCurrency();
  const format = useFormat();
  return (amount: number, from: string) => {
    const value = isCurrency(from) && isCurrency(viewer) ? convert(amount, from, viewer) : amount;
    const step = value >= 100_000 ? 1000 : 10;
    return format.price(Math.round(value / step) * step, isCurrency(viewer) ? viewer : from);
  };
}

/** Empty spots drawn in the notch at most; more say "+n". */
const CIRCLES = 5;
/** How many free months the card names at most. */
const MONTHS_SHOWN = 3;

export function PlaceCard({ place, example = false, className }: { place: Place; example?: boolean; className?: string }) {
  const t = useTranslations("simpuloPlaces.card");
  const price = usePlacePrice();
  const monthName = useMonthName();
  const l = place.listing;
  const frameRef = useRef<HTMLElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  useNotchClip(frameRef, clipRef);
  const href = `/places/${place.id}`;
  const rooms = roomsOf(place);
  const n = rooms.length;
  const months = availableMonthsOf(place);
  // The month's rent ÷ n × the guests' service fee (FEE_MODEL.serviceFeePercent).
  const rent = rooms.reduce((sum, r) => sum + r.pricePerMonth, 0) || place.monthlyRent || 0;
  const perPerson = n > 0 ? (rent / n) * (1 + FEE_MODEL.serviceFeePercent / 100) : 0;
  const photo = place.photos[0];
  const capsule = example ? t("example") : l?.curated ? t("curated") : undefined;
  const spots = (
    <>
      <span aria-hidden className="flex shrink-0 items-center gap-1">
        {Array.from({ length: Math.min(n, CIRCLES) }, (_, i) => (
          <span key={i} className="size-4 rounded-full border-[1.5px] border-dashed border-ink/45" />
        ))}
        {n > CIRCLES && <span className="text-small text-muted">{t("moreSpots", { count: n - CIRCLES })}</span>}
      </span>
      <span className="min-w-0 truncate whitespace-nowrap text-nav text-ink">{t("roomFor", { count: n })}</span>
    </>
  );

  return (
    <article ref={frameRef} data-notch="pending" data-place-card={place.id} className={cn("notch-frame card-hover group relative isolate aspect-4/5", className)}>
      <div className="card-depth h-full w-full">
        <div ref={clipRef} data-notch-clip data-surface="dark" className="relative h-full w-full overflow-hidden rounded-3xl rounded-tl-none bg-surface">
          <Link href={href} aria-label={place.name} className="absolute inset-0 block outline-none">
            {photo && <Img src={photo} alt={t("photoAlt", { name: place.name, number: 1 })} fill sizes={CARD_SIZES} loading="lazy" className="object-cover" />}
            {photo && [1, 2, 3, 4].map((level) => <Img key={level} src={photo} alt="" aria-hidden fill sizes={CARD_SIZES} className={`card-blur-img card-blur-img-${level} object-cover`} />)}
            {photo && <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: shadeOf(photo) }} />}
          </Link>

          {capsule && (
            <span className="absolute left-4 top-14 z-10 [text-shadow:none]" {...(!example && { "data-tooltip-info": t("curatedInfo") })}>
              <CardStatusChip>{capsule}</CardStatusChip>
            </span>
          )}
          <div className="absolute right-2 top-2 z-10 flex">
            <SaveButton stay={{ id: place.id, title: place.name }} place />
          </div>

          {/* Three lines: the name · the area and the free months · the price per person when full. */}
          <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-5 text-on-image", houseCardTextShadow)}>
            <h3 className={cn("truncate text-card-title", cardTitle)}>{place.name}</h3>
            <p className="mt-1 truncate text-small text-on-image/85">
              {placeLocation(place)} · {months.length ? months.slice(0, MONTHS_SHOWN).map((m) => monthName(m, "bare")).join(", ") : t("noMonths")}
            </p>
            {perPerson > 0 && <p className="mt-1 truncate text-body font-semibold text-on-image">{t("perPersonMonth", { price: price(perPerson, place.currency) })}</p>}
          </div>
          <svg aria-hidden data-card-edge className="card-edge pointer-events-none absolute inset-0 z-30 size-full overflow-visible">
            <path fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      </div>
      {/* The notch: the room it has – empty spots and "Room for n"; never the owner. */}
      <CardTab content={spots} className="max-w-[calc(100%-64px)]" />
    </article>
  );
}
