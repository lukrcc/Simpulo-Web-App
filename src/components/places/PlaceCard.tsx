"use client";

// A Simpulo Place as a card (CLAUDE.md "Places für Nutzer", "Places-Karten – Menschen im Ausschnitt"): the frame of Explore's House card
// (notched, 4:5, the photo's darkening, the heart, the hover). The notch shows people, by priority –
//   signed in: a) someone of Your people said "I'd join" ("Jonas wants to go") · b) others did ("Lena +2 want to go", 1–3 faces) · c) a
//   personal match ("✦ Fits your Apr dates" – the months of your "I'm in for") · d) "● New" (listed < 14 days) · e) "✦ Be the first";
//   visitors: no names, the faces blurred ("3 want to go"), no friend or match hint; "New" and "Be the first" alike.
// Only an opt-in counts as "want to go" ("I'd join" on the place's page, Place.wantToGo) – a saved heart stays private and shows nowhere.
// At the foot: the name, "5 bedrooms · pool · Bali", "~€550 pp · free Feb–Apr" (the month's rent ÷ n × the guests' fee). One photo, the
// whole card leads to the place's page (its one big "+ Open a House here"). With a mouse, on hover a small orange + circle (40px) top right
// starts the flow at once (visitors: the sign-in first, then on) – never on touch.
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useRef } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { CARD_SIZES, CardStatusChip, shadeOf } from "@/components/HouseCard";
import { useMonthName } from "@/components/explore/SearchFields";
import { CardTab } from "@/components/ui/CardTab";
import { cardTitle, houseCardTextShadow } from "@/components/ui/glass";
import { Img } from "@/components/ui/Img";
import { useNotchClip } from "@/components/ui/notch";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { SaveButton } from "@/components/ui/SaveButton";
import { FEE_MODEL } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { convert, isCurrency } from "@/lib/currency";
import { isActiveInFor } from "@/lib/inFor";
import { availableMonthsOf, hasPool, openHereHref, roomsOf } from "@/lib/simpuloPlaces";
import { findUser, useStore } from "@/lib/store";
import type { Place, User } from "@/lib/types";
import { useNow } from "@/lib/useNow";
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
/** "New": listed less than this many days ago. */
const NEW_DAYS = 14;

type Notch =
  | { kind: "people"; faces: User[]; text: string; blur: boolean }
  | { kind: "match"; text: string }
  | { kind: "new"; text: string }
  | { kind: "first"; text: string };

/** What the notch says (the priorities above). */
function usePlaceNotch(place: Place): Notch {
  const t = useTranslations("simpuloPlaces.card");
  const store = useStore();
  const monthName = useMonthName();
  const now = useNow();
  const me = store.currentUserId;
  return useMemo(() => {
    const going = (place.wantToGo ?? []).filter((id) => id !== me).map((id) => findUser(store, id)).filter((u): u is User => u !== undefined);
    if (!me) {
      if (going.length > 0) return { kind: "people", faces: going.slice(0, FACES), text: t("wantCount", { count: going.length }), blur: true };
    } else {
      const mine = new Set([...livedWithPeople(store, me), ...friendsOf(store, me)].map((u) => u.id));
      const friends = going.filter((u) => mine.has(u.id));
      const lead = friends.length > 0 ? friends : going;
      if (lead.length > 0) {
        const ordered = [...lead, ...going.filter((u) => !lead.includes(u))];
        const more = going.length - 1;
        return { kind: "people", faces: ordered.slice(0, FACES), text: more > 0 ? t("wantMore", { name: firstName(ordered[0]), more }) : t("wantOne", { name: firstName(ordered[0]) }), blur: false };
      }
      // A personal match: a month of your "I'm in for" in which the place is free.
      const free = new Set(availableMonthsOf(place));
      const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
      const months = today ? store.inFor.filter((x) => x.userId === me && isActiveInFor(x, today)).flatMap((x) => monthsBetween(x.monthFrom, x.monthTo)) : [];
      const hit = months.find((m) => free.has(m));
      if (hit) return { kind: "match", text: t("fitsDates", { month: monthName(hit, "bare") }) };
    }
    if (now !== null && now - Date.parse(place.createdAt) < NEW_DAYS * 86_400_000) return { kind: "new", text: t("new") };
    return { kind: "first", text: t("beFirstShort") };
  }, [place, me, store, now, t, monthName]);
}

/** "2027-03" … "2027-05" → each month in between. */
function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    if (out.length > 24) break;
  }
  return out;
}

export function PlaceCard({ place, example = false, className }: { place: Place; example?: boolean; className?: string }) {
  const t = useTranslations("simpuloPlaces.card");
  const price = usePlacePrice();
  const monthName = useMonthName();
  const store = useStore();
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const l = place.listing;
  const frameRef = useRef<HTMLElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  useNotchClip(frameRef, clipRef);
  const notch = usePlaceNotch(place);
  const href = `/places/${place.id}`;
  const rooms = roomsOf(place);
  const n = rooms.length;
  const months = availableMonthsOf(place);
  // The month's rent ÷ n × the guests' service fee (FEE_MODEL.serviceFeePercent).
  const rent = rooms.reduce((sum, r) => sum + r.pricePerMonth, 0) || place.monthlyRent || 0;
  const perPerson = n > 0 ? (rent / n) * (1 + FEE_MODEL.serviceFeePercent / 100) : 0;
  const photo = place.photos[0];
  const capsule = example ? t("example") : l?.curated ? t("curated") : undefined;
  const region = l?.location.region ?? l?.location.city ?? "";
  const facts = [t("bedrooms", { count: n }), ...(hasPool(place) ? [t("pool")] : []), ...(region ? [region] : [])].join(" · ");
  const freeLine = months.length === 0 ? t("noMonths") : months.length === 1 ? t("freeOne", { month: monthName(months[0], "bare") }) : t("freeRange", { from: monthName(months[0], "bare"), to: monthName(months[months.length - 1], "bare") });
  const openHere = () => {
    const go = () => router.push(openHereHref(place.id));
    if (store.currentUserId) go();
    else requireAuth(go, { reason: "open" });
  };

  const notchContent = (
    <>
      {notch.kind === "people" && (
        <span aria-hidden className="flex shrink-0 -space-x-1.5">
          {notch.faces.map((u) => (
            <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={22} className={cn("size-[22px] rounded-full ring-2 ring-(--bg)", notch.blur && "blur-[2px]")} />
          ))}
        </span>
      )}
      {notch.kind === "new" && <span aria-hidden className="size-2 shrink-0 rounded-full bg-(--brand-action)" />}
      <span className="min-w-0 truncate whitespace-nowrap text-nav text-ink">{notch.kind === "match" || notch.kind === "first" ? `✦ ${notch.text}` : notch.text}</span>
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
          <div className="absolute right-2 top-2 z-10 flex items-center gap-1">
            {/* Mouse only, on hover: the orange + – Open a House with this place, at once. Never on touch. */}
            <button
              type="button"
              onClick={openHere}
              aria-label={t("openHere")}
              className="flex size-10 items-center justify-center rounded-full bg-(--brand-action) text-on-signal opacity-0 shadow-(--shadow-sm) transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:hidden max-md:hidden"
            >
              <Plus aria-hidden className="size-5" strokeWidth={2.5} />
            </button>
            <SaveButton stay={{ id: place.id, title: place.name }} place />
          </div>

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
