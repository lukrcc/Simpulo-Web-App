"use client";

// /places/[id] – a host's own place ("Host from your place", CLAUDE.md "Klare Ziele für alle House-Karten"): only its owner sees it. The photo,
// the name, kind · free rooms · rent, the rental period, the windows opened in it (its Houses, each to the House's private area) and the two ways
// on: "Open a window" while the rental lasts, "Open again" from the newest past window. Anyone else: back to Your houses.
import { ContactSimpuloButton } from "@/components/help/ContactSimpulo";
import { ownerPartsFor } from "@/lib/ownerParts";
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { use, useEffect } from "react";
import { againHref, windowHref } from "@/components/create/model";
import { Container } from "@/components/layout/Container";
import { MyHouseTile } from "@/components/MyHouseTile";
import { BackCircle, BackLink, BackText } from "@/components/ui/BackButton";
import { headerActionPlus } from "@/components/ui/ActionButton";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { usePageSlot } from "@/lib/headerSlot";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FEE_MODEL } from "@/config/policies";
import type { Place, Stay } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/ActionButton";
import { Img } from "@/components/ui/Img";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { accommodationOf } from "@/config/accommodation";
import { useFormat } from "@/i18n/format";
import { areaHref } from "@/lib/houseTasks";
import { placeById, windowsOf } from "@/lib/ownPlaces";
import { findUser, getCrew, useStore } from "@/lib/store";
import { Bath, BedDouble, CalendarDays, Check, Heart, Plus, Waves, Wifi, type LucideIcon } from "lucide-react";
import { PlacePhotoRow } from "./PlacePhotoRow";
import { DarkBand } from "@/components/ui/DarkBand";
import { CardRow } from "@/components/ui/CardRow";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { useTodayIso } from "@/lib/birthDate";
import { HouseCard } from "@/components/HouseCard";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { HOST_APPLY_HREF } from "@/components/platform/useJoinWaitlist";
import { EXPLORE_GRID } from "@/config/explore";
import { launch, usePlatformPhase } from "@/config/platform";
import { availableMonthsOf, bathroomsOf, hasPool, housesAt, openHereHref, placeLocation, providerOf, roomsOf } from "@/lib/simpuloPlaces";
import { usePlacePrice } from "./PlaceCard";
import { useMonthName } from "@/components/explore/SearchFields";

export function PlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useTranslations("houses.places");
  const format = useFormat();
  const store = useStore();
  const router = useRouter();
  const place = placeById(store, id);
  const mine = Boolean(place && store.currentUserId && place.ownerId === store.currentUserId);
  const ready = store.sessionRestored;
  // A listed place (Simpulo Places) is public while live; everything else only for its owner.
  const visible = mine || place?.listing?.status === "live";
  useEffect(() => {
    if (ready && !visible) router.replace("/manage");
  }, [ready, visible, router]);
  if (!ready || !place || !visible) return <PageSkeleton />;
  if (place.listing) return <ListedPlace place={place} mine={mine} />;

  const today = new Date().toISOString().slice(0, 10);
  const windows = windowsOf(store, place.id);
  const lastPast = windows.filter((w) => w.endDate.slice(0, 10) < today).at(-1);
  const canOpen = place.rentTo > today;
  const kind = accommodationOf(place.accommodationType)?.type.label ?? "";
  return (
    <Container className="explore-width pb-16 pt-8 md:pt-10">
      <BackLink href="/manage" className="inline-flex items-center gap-1 text-small font-semibold text-muted transition-colors hover:text-ink">
        <ChevronLeft aria-hidden className="size-4" />
        {t("back")}
      </BackLink>
      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <span className="relative block aspect-[4/3] overflow-hidden rounded-2xl bg-ink/5">
          {place.photos[0] && <Img src={place.photos[0]} alt="" fill sizes="(min-width: 744px) 40vw, 100vw" className="object-cover" />}
        </span>
        <div className="min-w-0">
          <h1 className="text-h1 text-ink">{place.name}</h1>
          <p className="mt-2 text-body-lg text-muted">
            {t("meta", { kind: kind ? kind.charAt(0).toUpperCase() + kind.slice(1) : place.address.city, rooms: place.freeSpots, rent: format.price(place.monthlyRent, place.currency) })}
          </p>
          <p className="mt-1 text-body text-muted">{t("rental", { range: format.longRange(place.rentFrom, place.rentTo) ?? "" })}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {canOpen && <Button href={windowHref(place.id)}>{t("openWindow")}</Button>}
            {lastPast && (
              <Button variant="secondary" href={againHref(lastPast.id)}>
                {t("openAgain")}
              </Button>
            )}
          </div>
        </div>
      </div>
      <h2 className="mt-12 text-row text-ink">{t("windowsTitle")}</h2>
      {windows.length === 0 ? (
        <p className="mt-3 text-body text-muted">{t("noWindows")}</p>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-x-(--explore-gap) gap-y-8 sm:grid-cols-2 split:grid-cols-4">
          {windows.map((stay) => (
            <li key={stay.id} className="min-w-0">
              <MyHouseTile stay={stay} href={areaHref(stay)} label={stay.endDate.slice(0, 10) < today ? t("windowPast") : t("windowComing")} />
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}

/** How many suggestions "Maybe for you" shows. */
const SUGGESTIONS = 12;

/**
 * A listed place (CLAUDE.md "Ortsseite – Kapsel oben, kompakter Kopf, Apple-Galerie"): the header shows no search capsule here but the
 * place's own floating capsule (PlaceCapsule, the header's glass, 48px, centred, sticky) with the round back button on its left. Then the
 * title (large, left), one grey line "Canggu, Bali · {short description}", the gallery, the facts in a row (Rooms · Baths · Wi-Fi · Pool ·
 * Min. stay) and the small grey "Owner · Lukas · Exact address shared after booking". The rooms, the free months (each a way into Open a
 * House with this place and month), "Join a House here", the dark band "Maybe for you", "Legal details"; the owner's "Contact Simpulo" at
 * the very end.
 */
function ListedPlace({ place, mine }: { place: Place; mine: boolean }) {
  const tp = useTranslations("simpuloPlaces.page");
  const price = usePlacePrice();
  const monthName = useMonthName();
  const store = useStore();
  const phase = usePlatformPhase();
  const prelaunch = phase === "prelaunch";
  const today = useTodayIso();
  const openHouse = useOpenHere(place);
  const l = place.listing!;
  const provider = providerOf(place, store.users);
  const rooms = roomsOf(place);
  const baths = bathroomsOf(place);
  const months = availableMonthsOf(place);
  const photos = place.photos.slice(0, 8);
  // Houses here that still run; none – the section isn't there at all.
  const houses = housesAt(store.stays, place.id).filter((s) => !today || s.endDate.slice(0, 10) >= today);
  // "Maybe for you": open Houses from Explore (what anyone sees), not this place's, the same country first, then the soonest.
  const here = new Set(houses.map((s) => s.id));
  const suggestions = getVisibleHouses(store.stays, phase)
    .filter((s) => !here.has(s.id) && s.status === "published" && (!today || s.startDate.slice(0, 10) >= today))
    .toSorted((a, b) => Number(sameRegion(b, l)) - Number(sameRegion(a, l)) || a.startDate.localeCompare(b.startDate))
    .slice(0, SUGGESTIONS);
  const facts: { key: string; icon: LucideIcon; label: string; value: string }[] = [
    { key: "rooms", icon: BedDouble, label: tp("rooms"), value: String(rooms.length) },
    { key: "baths", icon: Bath, label: tp("baths"), value: baths !== null ? String(baths) : "–" },
    { key: "wifi", icon: Wifi, label: tp("wifi"), value: l.workspace.wifiMbps ? tp("wifiValue", { mbps: l.workspace.wifiMbps }) : "–" },
    { key: "pool", icon: Waves, label: tp("pool"), value: hasPool(place) ? tp("yes") : tp("no") },
    { key: "stay", icon: CalendarDays, label: tp("minStay"), value: tp("minStayValue", { weeks: l.minStayWeeks }) },
  ];
  return (
    <>
      <PlaceCapsule place={place} mine={mine} />
      <Container className="pt-6 md:pt-2">
        {/* Phones: no floating header – the back link and the capsule's content in the page. */}
        <BackText fallback={mine ? "/owner/places" : "/places"} className="md:hidden" />
        <h1 className="text-h1 text-ink max-md:mt-4">{place.name}</h1>
        <p className="mt-2 max-w-[760px] text-body-lg text-muted">{[placeLocation(place), l.shortDescription].filter(Boolean).join(" · ")}</p>
        <div className="mt-4 md:hidden">
          <CapsuleContent place={place} mine={mine} wrap />
        </div>
      </Container>
      <div className="mt-6">
        <PlacePhotoRow photos={photos} name={place.name} />
      </div>
      <Container className="pb-(--section-gap)">
        {/* The facts in one row, each with a quiet icon. */}
        {/* The facts as ONE dark rounded bar (CLAUDE.md "Light Mode – dunkle Inseln"): light numbers, grey labels. */}
        <ul data-facts-bar className="ground-dark mt-6 grid grid-cols-2 gap-x-6 gap-y-4 rounded-(--card-radius) px-6 py-5 sm:grid-cols-3 split:grid-cols-6">
          {facts.map(({ key, icon: Icon, label, value }) => (
            <li key={key} className="flex min-w-0 items-center gap-3">
              <Icon aria-hidden className="size-5 shrink-0 text-muted" strokeWidth={1.75} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-h3 text-ink">{value}</span>
                <span className="text-small text-muted">{label}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-small text-muted">
          <span className="inline-flex items-center gap-1.5">
            {provider.kind === "simpulo" ? tp("runBySimpulo") : provider.verified ? tp("verifiedOwner", { name: provider.firstName }) : tp("owner", { name: provider.firstName })}
            {provider.kind === "owner" && provider.verified && <VerifiedBadge size={14} />}
          </span>
          <span aria-hidden>·</span>
          <span>{tp("addressAfter")}</span>
        </p>

        {/* The rooms: each a white card – name, size, ensuite or shared bath as a capsule, the price a month. */}
        <section className="mt-(--section-gap)">
          <h2 className="text-row text-ink">{tp("roomsTitle")}</h2>
          <ul className="mt-4 grid grid-cols-1 gap-(--card-gap) sm:grid-cols-2 split:grid-cols-3">
            {rooms.map((r) => (
              <li key={r.id} className="flex min-w-0 flex-col gap-3 rounded-(--card-radius) bg-(--raised-plain) p-5">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-body font-semibold text-ink">{r.name}</span>
                  {r.sizeM2 > 0 && <span className="shrink-0 text-small text-muted">{tp("roomSize", { size: r.sizeM2 })}</span>}
                </span>
                <span className="flex items-center justify-between gap-3">
                  <span className="panel-cap pointer-events-none h-8! px-3! text-small!">{r.ensuite ? tp("ensuite") : tp("shared")}</span>
                  <span className="shrink-0 text-body text-ink">{tp("perMonth", { price: price(r.pricePerMonth, place.currency) })}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-small text-muted">{tp("pricesNote")}</p>
        </section>

        {/* The free months: each chip starts Open a House with this place and month (the owner sees them only). */}
        {months.length > 0 && (
          <section className="mt-(--section-gap)">
            <h2 className="text-row text-ink">{tp("availability")}</h2>
            <ul className="mt-4 flex flex-wrap gap-2 rounded-(--card-radius) bg-(--raised-plain) p-5">
              {months.map((m) => (
                <li key={m}>
                  {mine ? (
                    <span className="panel-cap pointer-events-none">{monthName(m, true)}</span>
                  ) : (
                    <a href={openHouse.href(m)} onClick={(e) => openHouse.go(e, m)} className="panel-cap" aria-label={tp("startIn", { month: monthName(m, true) })}>
                      {monthName(m, true)}
                    </a>
                  )}
                </li>
              ))}
            </ul>
            {!mine && <p className="mt-3 text-small text-muted">{prelaunch ? tp("example", { month: launch.targetMonth }) : tp("monthsNote")}</p>}
          </section>
        )}

        {/* Join a House here – only with Houses; without, no section at all. */}
        {houses.length > 0 && (
          <section className="mt-(--section-gap)">
            <h2 className="text-row text-ink">{tp("joinHere")}</h2>
            <ul className={`${EXPLORE_GRID} mt-4`}>
              {houses.map((stay) => (
                <li key={stay.id} className="min-w-0">
                  <HouseCard stay={stay} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>

      {/* "Maybe for you" – the dark band of Your houses' "For your next trip" (DarkBand + CardRow), Houses one can join right away. */}
      {suggestions.length > 0 && (
        <DarkBand className="my-0">
          <CardRow
            id="maybeForYou"
            title={tp("maybeForYou")}
            cards={suggestions.map((stay) => ({ key: stay.id, node: <HouseCard variant="shelf" stay={stay} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} /> }))}
            cols={4}
            showCount={false}
            seeAll="/houses"
          />
        </DarkBand>
      )}

      {/* At the very end: the provider's legal details (folded) and, for the owner, "Contact Simpulo". */}
      {(l.legal || (mine && ownerPartsFor(place))) && (
        <Container className="flex flex-col items-start gap-6 pb-16 pt-(--section-gap)">
          {l.legal && (
            <details className="group max-w-[680px]">
              <summary className="cursor-pointer list-none text-small font-semibold text-muted transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
                {tp("legal")} <span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span>
              </summary>
              <p className="mt-3 text-small text-ink">{tp(`providerType.${l.legal.providerType}`)}</p>
              <p className="mt-1 text-small text-muted">{l.legal.details}</p>
            </details>
          )}
          {mine && ownerPartsFor(place) && <ContactSimpuloButton role="owner" placeId={place.id} />}
        </Container>
      )}
    </>
  );
}

/** "Open a House" with this place (and a month): before the launch the host application; logged out the sign-in first, then on. */
function useOpenHere(place: Place) {
  const store = useStore();
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const prelaunch = usePlatformPhase() === "prelaunch";
  const href = (month?: string) => (prelaunch ? HOST_APPLY_HREF : `${openHereHref(place.id)}${month ? `&month=${month}` : ""}`);
  const go = (e: { preventDefault: () => void }, month?: string) => {
    if (store.currentUserId) return;
    e.preventDefault();
    requireAuth(() => router.push(href(month)), { reason: "open" });
  };
  return { href, go, prelaunch };
}

/**
 * The place's capsule in the header (from 744px): portalled into the header's page slot – the header's glass, 48px, centred, sticky with
 * it – and the round back button floating on the left. Only while a place page is the page (Next keeps a left page mounted).
 */
function PlaceCapsule({ place, mine }: { place: Place; mine: boolean }) {
  const tp = useTranslations("simpuloPlaces.page");
  const slot = usePageSlot();
  const pathname = usePathname();
  if (!slot || !pathname.startsWith("/places/")) return null;
  return createPortal(
    <>
      <BackCircle fallback={mine ? "/owner/places" : "/places"} label={tp("back")} className="pointer-events-auto fixed left-(--page-gutter) top-[calc(var(--band-h)+12px)]" />
      <div data-place-capsule className="material flex h-12 max-w-[calc(100vw-2*var(--page-gutter)-128px)] items-center gap-3 rounded-full py-1 pl-5 pr-1">
        <CapsuleContent place={place} mine={mine} />
      </div>
    </>,
    slot,
  );
}

/** What the capsule says, per role (CLAUDE.md "Ortsseite"): users and visitors the price range, rooms, who wants to go, "I'd join" and "+ Open
 *  a House"; the owner the status, Edit and Pause. */
function CapsuleContent({ place, mine, wrap = false }: { place: Place; mine: boolean; /** Phones: in the page, may wrap */ wrap?: boolean }) {
  const t = useTranslations("listPlace.page");
  const tl = useTranslations("listPlace");
  const tp = useTranslations("simpuloPlaces.page");
  const tc = useTranslations("simpuloPlaces.card");
  const price = usePlacePrice();
  const store = useStore();
  const requireAuth = useRequireAuth();
  const openHouse = useOpenHere(place);
  const me = store.currentUserId;
  const l = place.listing!;
  const paused = l.status === "paused";
  const line = cn("flex items-center gap-2", wrap ? "flex-wrap" : "min-w-0");
  const button = "inline-flex h-10 shrink-0 items-center gap-2 rounded-full text-body font-semibold whitespace-nowrap transition-[filter,transform] duration-150 hover:brightness-95 active:scale-[0.97]";
  if (mine) {
    return (
      <div className={line}>
        <span className="inline-flex shrink-0 items-center gap-2 pr-1 text-body font-semibold text-ink">
          <span aria-hidden className={cn("size-2 rounded-full", l.status === "live" ? "bg-success" : "bg-faint")} />
          {tl(`status.${l.status}`)}
        </span>
        <Link href={`/places/new?edit=${place.id}`} className={cn(button, "bg-(--surface) px-4 text-ink ring-1 ring-ink/8")}>
          {t("edit")}
        </Link>
        {(l.status === "live" || paused) && (
          <button type="button" onClick={() => store.updatePlace(place.id, {}, { status: paused ? "live" : "paused" })} className={cn(button, "bg-(--surface) px-4 text-ink ring-1 ring-ink/8")}>
            {paused ? t("resume") : t("pause")}
          </button>
        )}
      </div>
    );
  }
  const prices = roomsOf(place).map((r) => r.pricePerMonth * (1 + FEE_MODEL.serviceFeePercent / 100));
  const low = prices.length ? Math.min(...prices) : 0;
  const high = prices.length ? Math.max(...prices) : 0;
  const going = (place.wantToGo ?? []).map((id) => findUser(store, id)).filter((u): u is NonNullable<typeof u> => Boolean(u));
  const joining = Boolean(me && place.wantToGo?.includes(me));
  return (
    <div className={line}>
      <span className={cn("flex items-center gap-2 text-body text-ink", wrap ? "flex-wrap" : "min-w-0 truncate")}>
        {low > 0 && <span className="shrink-0 font-semibold tabular-nums">{low === high ? tp("capsulePriceOne", { price: price(low, place.currency) }) : tp("capsulePrice", { low: price(low, place.currency), high: price(high, place.currency) })}</span>}
        <span aria-hidden className="text-muted">·</span>
        <span className="shrink-0">{tc("rooms", { count: roomsOf(place).length })}</span>
        {going.length > 0 && (
          <>
            <span aria-hidden className="text-muted">·</span>
            <span aria-hidden className="flex shrink-0 -space-x-1.5">
              {going.slice(0, 3).map((u) => (
                <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={22} className={cn("size-[22px] rounded-full ring-2 ring-(--surface)", !me && "blur-[2px]")} />
              ))}
            </span>
            <span className="shrink-0 text-muted">{tc("wantCount", { count: going.length })}</span>
          </>
        )}
      </span>
      {/* "I'd join": public (it shows as "want to go" on the place's card), taken back with a click. Logged out: sign in first, then it's set. */}
      <button type="button" aria-pressed={joining} onClick={() => requireAuth(() => store.toggleWantToGo(place.id), { reason: "save" })} className={cn(button, "bg-(--surface) px-4 text-ink ring-1 ring-ink/8")}>
        {joining ? <Check aria-hidden className="size-4" strokeWidth={2.5} /> : <Heart aria-hidden className="size-4" />}
        {joining ? tp("joinOn") : tp("join")}
      </button>
      <a href={openHouse.href()} onClick={(e) => openHouse.go(e)} className={cn(button, "bg-(--action-bg) pl-1 pr-4 text-(--action-text)")}>
        <span aria-hidden className={headerActionPlus}>
          <Plus strokeWidth={2.5} />
        </span>
        {openHouse.prelaunch ? tp("applyHere") : tp("openHouse")}
      </a>
    </div>
  );
}

/** Is a House in the place's country (or region)? */
function sameRegion(stay: Stay, l: NonNullable<Place["listing"]>): boolean {
  const names = [stay.region, stay.location?.country].filter(Boolean).map((x) => String(x).toLowerCase());
  const here = [l.location.country, l.location.region].filter(Boolean).map((x) => String(x).toLowerCase());
  return names.some((n) => here.some((h) => n.includes(h)));
}
