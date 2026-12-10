"use client";

// A Simpulo Place as a card (CLAUDE.md "Places-Karten neu"): wide (16:9), the frame of Explore's House card (notched, the photo's darkening)
// – no heart, no badge, no hover button, no scale on hover (only the pointer). The notch always shows people:
//   signed in: a) someone of Your people said "I'd join" ("Jonas wants to go") · b) others did (1–3 faces, "Marco +2 want to go") · c) nobody: the place "📍 Canggu" (then the line under the name has no place) – formerly
//   "✦ Be the first to go"; visitors: the faces blurred, only the number ("3 want to go"), else the place too.
// "want to go" is only who said "I'd join" on the place's page (public, opt-in, Place.wantToGo); a saved heart never shows.
// At the foot, on the photo: the name, "5 bedrooms · pool · Bali", "~€530 pp · free Jan–Jun" (the month's rent ÷ n × the guests' fee).
// The whole card leads to the place's page.
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useRef } from "react";
import { CARD_SIZES, shadeOf } from "@/components/HouseCard";
import { useMonthName } from "@/components/explore/SearchFields";
import { CardTab } from "@/components/ui/CardTab";
import { cardTitle, houseCardTextShadow } from "@/components/ui/glass";
import { Img } from "@/components/ui/Img";
import { useNotchClip } from "@/components/ui/notch";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { FEE_MODEL } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { convert, isCurrency } from "@/lib/currency";
import { availableMonthsOf, hasPool, roomsOf } from "@/lib/simpuloPlaces";
import { findUser, useStore } from "@/lib/store";
import type { Place, User } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { cn, firstName } from "@/lib/utils";
import { friendsOf, livedWithPeople } from "@/lib/yourPeople";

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

/** Faces in the notch at most. */
const FACES = 3;

type Notch = { kind: "people"; faces: User[]; text: string; blur: boolean } | { kind: "place"; text: string };

/** What the notch says: people when someone said "I'd join" (the priorities above), otherwise the place – "📍 Canggu". */
function usePlaceNotch(place: Place, town: string): Notch {
  const t = useTranslations("simpuloPlaces.card");
  const store = useStore();
  const me = store.currentUserId;
  return useMemo(() => {
    const going = (place.wantToGo ?? []).filter((id) => id !== me).map((id) => findUser(store, id)).filter((u): u is User => u !== undefined);
    if (going.length === 0) return { kind: "place", text: town };
    if (!me) return { kind: "people", faces: going.slice(0, FACES), text: t("wantCount", { count: going.length }), blur: true };
    const mine = new Set([...livedWithPeople(store, me), ...friendsOf(store, me)].map((u) => u.id));
    // Your people first, then the others.
    const ordered = [...going.filter((u) => mine.has(u.id)), ...going.filter((u) => !mine.has(u.id))];
    const more = going.length - 1;
    return { kind: "people", faces: ordered.slice(0, FACES), text: more > 0 ? t("wantMore", { name: firstName(ordered[0]), more }) : t("wantOne", { name: firstName(ordered[0]) }), blur: false };
  }, [place, me, store, t, town]);
}

export function PlaceCard({ place, className }: { place: Place; className?: string }) {
  const t = useTranslations("simpuloPlaces.card");
  const price = usePlacePrice();
  const monthName = useMonthName();
  const l = place.listing;
  const frameRef = useRef<HTMLElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  useNotchClip(frameRef, clipRef);
  // The town for the notch (CLAUDE.md "Ausschnitt ohne Interessenten zeigt Ort"): the city, else the area.
  const town = l?.location.city || l?.location.area || l?.location.region || place.address.city;
  const notch = usePlaceNotch(place, town);
  const href = `/places/${place.id}`;
  const rooms = roomsOf(place);
  const n = rooms.length;
  const months = availableMonthsOf(place);
  // The month's rent ÷ n × the guests' service fee (FEE_MODEL.serviceFeePercent).
  const rent = rooms.reduce((sum, r) => sum + r.pricePerMonth, 0) || place.monthlyRent || 0;
  const perPerson = n > 0 ? (rent / n) * (1 + FEE_MODEL.serviceFeePercent / 100) : 0;
  const photo = place.photos[0];
  const region = l?.location.region ?? l?.location.city ?? "";
  // With the place in the notch, the line under the name leaves it out ("5 bedrooms · pool").
  const facts = [t("bedrooms", { count: n }), ...(hasPool(place) ? [t("pool")] : []), ...(region && notch.kind === "people" ? [region] : [])].join(" · ");
  const freeLine = months.length === 0 ? t("noMonths") : months.length === 1 ? t("freeOne", { month: monthName(months[0], "bare") }) : t("freeRange", { from: monthName(months[0], "bare"), to: monthName(months[months.length - 1], "bare") });

  const notchContent = (
    <>
      {notch.kind === "people" && (
        <span aria-hidden className="flex shrink-0 -space-x-1.5">
          {notch.faces.map((u) => (
            <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={22} className={cn("size-[22px] rounded-full ring-2 ring-(--bg)", notch.blur && "blur-[2px]")} />
          ))}
        </span>
      )}
      <span className="min-w-0 truncate whitespace-nowrap text-nav text-ink">{notch.kind === "place" ? `📍 ${notch.text}` : notch.text}</span>
    </>
  );

  return (
    <article ref={frameRef} data-notch="pending" data-place-card={place.id} className={cn("notch-frame group relative isolate aspect-video cursor-pointer", className)}>
      <div className="card-depth h-full w-full">
        <div ref={clipRef} data-notch-clip data-surface="dark" className="relative h-full w-full overflow-hidden rounded-3xl rounded-tl-none bg-surface">
          <Link href={href} aria-label={place.name} className="absolute inset-0 block outline-none">
            {photo && <Img src={photo} alt={t("photoAlt", { name: place.name, number: 1 })} fill sizes={CARD_SIZES} loading="lazy" className="object-cover" />}
            {photo && [1, 2, 3, 4].map((level) => <Img key={level} src={photo} alt="" aria-hidden fill sizes={CARD_SIZES} className={`card-blur-img card-blur-img-${level} object-cover`} />)}
            {photo && <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: shadeOf(photo) }} />}
          </Link>

          {/* The name, the facts, the price and the free months. */}
          <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-5 text-on-image", houseCardTextShadow)}>
            <h3 className={cn("truncate text-card-title", cardTitle)}>{place.name}</h3>
            <p className="mt-1 truncate text-small text-on-image/85">{facts}</p>
            <p className="mt-1 truncate text-body font-semibold text-on-image">
              {perPerson > 0 ? `${t("approxPp", { price: price(perPerson, place.currency) })} · ${freeLine}` : freeLine}
            </p>
          </div>
          <svg aria-hidden data-card-edge className="card-edge pointer-events-none absolute inset-0 z-30 size-full overflow-visible">
            <path fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      </div>
      {/* The notch: people first (see above). */}
      <CardTab content={notchContent} className="max-w-[calc(100%-64px)]" />
    </article>
  );
}
