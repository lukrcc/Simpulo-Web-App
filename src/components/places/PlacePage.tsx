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
import { BackLink, BackText } from "@/components/ui/BackButton";
import { PHOTO_BADGE } from "@/components/HouseCard";
import type { Place, Stay } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/ActionButton";
import { Img } from "@/components/ui/Img";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { accommodationOf } from "@/config/accommodation";
import { useFormat } from "@/i18n/format";
import { areaHref } from "@/lib/houseTasks";
import { placeById, windowsOf } from "@/lib/ownPlaces";
import { findUser, getCrew, getCurrentUser, useStore } from "@/lib/store";
import { Bath, BedDouble, CalendarDays, Check, Heart, Laptop, Plus, Waves, Wifi, type LucideIcon } from "lucide-react";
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
 * A listed place (CLAUDE.md "Places für Nutzer" › Place-Seite): calm and photo-led, cards with space on the page grid. Back · the photos (one
 * large left, four right, each a rounded card; a click opens the gallery; "Curated"/"Example" on the large one) · the title row (name, "Type ·
 * area"; right "Open a House here" + "Save" and under them the one quiet line that a Place is only lived in as a House) · the description
 * with the provider and "Exact address shared after booking" · six white fact cards with a quiet icon · the rooms as white cards · the free
 * months in one white card · "Join a House here" (only with Houses) · the dark band "Maybe for you" (Houses from Explore, the same region
 * first) · "Legal details" folded at the very end. The owner gets Edit and Pause instead of the buttons.
 */
function ListedPlace({ place, mine }: { place: Place; mine: boolean }) {
  const t = useTranslations("listPlace.page");
  const tl = useTranslations("listPlace");
  const tp = useTranslations("simpuloPlaces.page");
  const tc = useTranslations("simpuloPlaces.card");
  const price = usePlacePrice();
  const monthName = useMonthName();
  const store = useStore();
  const requireAuth = useRequireAuth();
  const phase = usePlatformPhase();
  const prelaunch = phase === "prelaunch";
  const today = useTodayIso();
  const l = place.listing!;
  const paused = l.status === "paused";
  const provider = providerOf(place, store.users);
  const me = getCurrentUser(store);
  const saved = Boolean(me?.settings?.savedPlaceIds?.includes(place.id));
  const joining = Boolean(me && place.wantToGo?.includes(me.id));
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
    { key: "work", icon: Laptop, label: tp("workspaces"), value: String(l.workspace.desks) },
    { key: "wifi", icon: Wifi, label: tp("wifi"), value: l.workspace.wifiMbps ? tp("wifiValue", { mbps: l.workspace.wifiMbps }) : "–" },
    { key: "pool", icon: Waves, label: tp("pool"), value: hasPool(place) ? tp("yes") : tp("no") },
    { key: "stay", icon: CalendarDays, label: tp("minStay"), value: tp("minStayValue", { weeks: l.minStayWeeks }) },
  ];
  const badge = prelaunch ? tc("example") : l.curated ? tc("curated") : null;
  return (
    <>
      <Container className="pt-6 md:pt-8">
        <BackText fallback={mine ? "/owner/places" : "/places"} />

      </Container>
      {/* The photos as one row (PlacePhotoRow – the same for users and the owner): from the page's gutter to the window's right edge, so
          outside the container; the badge only on the first. */}
      <div className="mt-4">
        <PlacePhotoRow photos={photos} name={place.name} badge={badge && <span className={cn(PHOTO_BADGE, "absolute left-4 top-4")}>{badge}</span>} />
      </div>
      <Container className="pb-(--section-gap)">

        {/* Title row: the name and "Type · area" left; the actions right, the one quiet line under them. */}
        <div className="mt-8 flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
          <div className="min-w-0">
            <h1 className="text-h1 text-ink">{place.name}</h1>
            <p className="mt-2 text-body-lg text-muted">{[tc(`types.${l.type}`), placeLocation(place)].join(" · ")}</p>
          </div>
          <div className="flex flex-col items-start gap-2 md:items-end">
            {mine ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn(PHOTO_BADGE, "bg-ink/70")}>{tl(`status.${l.status}`)}</span>
                <Button variant="secondary" href={`/places/new?edit=${place.id}`}>
                  {t("edit")}
                </Button>
                {(l.status === "live" || paused) && (
                  <Button variant="secondary" onClick={() => store.updatePlace(place.id, {}, { status: paused ? "live" : "paused" })}>
                    {paused ? t("resume") : t("pause")}
                  </Button>
                )}
                {/* Owners ask Simpulo about this place – behind OWNER_PLACES_ENABLED or a place the team listed (CLAUDE.md "Admin-Postfach"). */}
                {ownerPartsFor(place) && <ContactSimpuloButton role="owner" placeId={place.id} className="ml-2" />}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {/* The page's one big "+ Open a House here" (CLAUDE.md "Places-Karten – Menschen im Ausschnitt") – Open a House with this place. */}
                <Button href={prelaunch ? HOST_APPLY_HREF : openHereHref(place.id)}>
                  {!prelaunch && <Plus aria-hidden className="size-4" strokeWidth={2.5} />}
                  {prelaunch ? tp("applyHere") : tp("openHere")}
                </Button>
                {/* "I'd join": an opt-in, taken back any time – only then you show as "wants to go" on this place (never the saved heart). */}
                <Button variant="secondary" aria-pressed={joining} onClick={() => requireAuth(() => store.toggleWantToGo(place.id), { reason: "save" })}>
                  {joining && <Check aria-hidden className="size-4" strokeWidth={2.5} />}
                  {joining ? tp("joinOn") : tp("join")}
                </Button>
                <Button variant="secondary" aria-pressed={saved} onClick={() => requireAuth(() => store.toggleSavedPlace(place.id), { reason: "save" })}>
                  <Heart aria-hidden className={cn("size-4", saved && "fill-current")} />
                  {saved ? tp("saved") : tp("save")}
                </Button>
              </div>
            )}
            {/* Only for users – the owner knows (CLAUDE.md "Places für Nutzer"). */}
            {!mine && <p className="text-small text-muted">{prelaunch ? tp("example", { month: launch.targetMonth }) : tp("onlyAsHouse")}</p>}
            {!mine && <p className="text-small text-muted">{tp("joinNote")}</p>}
          </div>
        </div>

        {/* The description, then small: who offers it – and only the area, the address after booking. */}
        <div className="mt-6 max-w-[680px]">
          {l.shortDescription && <p className="text-body-lg text-ink">{l.shortDescription}</p>}
          <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-small text-muted">
            <span className="inline-flex items-center gap-1.5">
              {provider.kind === "simpulo" ? tp("runBySimpulo") : provider.verified ? tp("verifiedOwner", { name: provider.firstName }) : tp("owner", { name: provider.firstName })}
              {provider.kind === "owner" && provider.verified && <VerifiedBadge size={14} />}
            </span>
            <span aria-hidden>·</span>
            <span>{tp("addressAfter")}</span>
          </p>
        </div>

        {/* Six white fact cards, each with a quiet icon. */}
        <ul className="mt-(--section-gap) grid grid-cols-2 gap-(--card-gap) sm:grid-cols-3 split:grid-cols-6">
          {facts.map(({ key, icon: Icon, label, value }) => (
            <li key={key} className="flex min-w-0 flex-col gap-3 rounded-(--card-radius) bg-(--raised-plain) p-5">
              <Icon aria-hidden className="size-5 text-muted" strokeWidth={1.75} />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-h3 text-ink">{value}</span>
                <span className="text-small text-muted">{label}</span>
              </span>
            </li>
          ))}
        </ul>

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

        {/* The free months – capsules in one white card. */}
        {months.length > 0 && (
          <section className="mt-(--section-gap)">
            <h2 className="text-row text-ink">{tp("availability")}</h2>
            <ul className="mt-4 flex flex-wrap gap-2 rounded-(--card-radius) bg-(--raised-plain) p-5">
              {months.map((m) => (
                <li key={m} className="panel-cap pointer-events-none">
                  {monthName(m, true)}
                </li>
              ))}
            </ul>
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

      {/* Folded away at the very end: the provider's legal details (mock). */}
      {l.legal && (
        <Container className="pb-16 pt-(--section-gap)">
          <details className="group max-w-[680px]">
            <summary className="cursor-pointer list-none text-small font-semibold text-muted transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
              {tp("legal")} <span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span>
            </summary>
            <p className="mt-3 text-small text-ink">{tp(`providerType.${l.legal.providerType}`)}</p>
            <p className="mt-1 text-small text-muted">{l.legal.details}</p>
          </details>
        </Container>
      )}
    </>
  );
}

/** Is a House in the place's country (or region)? */
function sameRegion(stay: Stay, l: NonNullable<Place["listing"]>): boolean {
  const names = [stay.region, stay.location?.country].filter(Boolean).map((x) => String(x).toLowerCase());
  const here = [l.location.country, l.location.region].filter(Boolean).map((x) => String(x).toLowerCase());
  return names.some((n) => here.some((h) => n.includes(h)));
}
