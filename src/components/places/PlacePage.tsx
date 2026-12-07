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
import type { Place } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/ActionButton";
import { Img } from "@/components/ui/Img";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { accommodationOf } from "@/config/accommodation";
import { useFormat } from "@/i18n/format";
import { areaHref } from "@/lib/houseTasks";
import { placeById, windowsOf } from "@/lib/ownPlaces";
import { useStore } from "@/lib/store";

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
    if (ready && !visible) router.replace("/your-houses");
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
      <BackLink href="/your-houses" className="inline-flex items-center gap-1 text-small font-semibold text-muted transition-colors hover:text-ink">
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

/**
 * A listed place (CLAUDE.md "Simpulo Places"): the photos, the facts (type, where, rooms and beds, work setup, extras, the minimum stay, the
 * price), the availability as periods, "Houses here" (open and past Houses at this place). Never bookable alone – a House is. The owner also
 * gets Edit and Pause (and back to live).
 */
function ListedPlace({ place, mine }: { place: Place; mine: boolean }) {
  const t = useTranslations("listPlace.page");
  const tl = useTranslations("listPlace");
  const format = useFormat();
  const store = useStore();
  const l = place.listing!;
  const houses = windowsOf(store, place.id);
  const paused = l.status === "paused";
  return (
    <Container className="explore-width pb-16 pt-6 md:pt-10">
      <BackText fallback={mine ? "/your-houses" : "/explore"} />
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-h1 text-ink">{place.name}</h1>
          <p className="mt-2 text-body-lg text-muted">{[tl(`types.${l.type}`), [l.location.area, l.location.city, l.location.country].filter(Boolean).join(", ")].join(" · ")}</p>
        </div>
        {mine && (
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
        )}
      </div>
      <ul className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-4">
        {place.photos.slice(0, 8).map((src, i) => (
          <li key={src} className={cn("relative overflow-hidden rounded-2xl bg-ink/5", i === 0 ? "col-span-2 row-span-2 aspect-square" : "aspect-square")}>
            <Img src={src} alt="" fill sizes="(min-width: 744px) 25vw, 50vw" className="object-cover" unoptimized={src.startsWith("blob:")} />
          </li>
        ))}
      </ul>
      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <section>
          <h2 className="text-row text-ink">{t("facts")}</h2>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 text-body">
            <Fact label={t("rooms")} value={tl("roomsLine", { rooms: l.roomKinds.length, beds: l.beds })} />
            <Fact label={t("roomKinds")} value={t("roomKindsLine", { private: l.roomKinds.filter((k) => k === "private").length, shared: l.roomKinds.filter((k) => k === "shared").length })} />
            <Fact label={t("work")} value={tl("workLine", { wifi: l.workspace.wifiMbps ?? "–", desks: l.workspace.desks })} />
            <Fact label={t("minStay")} value={t("minStayLine", { weeks: l.minStayWeeks })} />
            <Fact label={t("price")} value={`${format.price(l.price.amount, place.currency)} ${tl(`priceSuffix.${l.price.mode}`)}`} />
            <Fact label={t("host")} value={l.ownerHosts ? t("hosted") : t("crew")} />
            {l.extras.length > 0 && <Fact label={t("extras")} value={l.extras.join(" · ")} />}
          </dl>
          <p className="mt-4 text-small text-muted">{t("onlyAsHouse")}</p>
        </section>
        <section>
          <h2 className="text-row text-ink">{t("availability")}</h2>
          <ul className="mt-4 flex flex-col gap-2">
            {l.availability.map((p) => (
              <li key={`${p.from}-${p.to}`} className="text-body text-ink">
                {format.longRange(p.from, p.to)}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <h2 className="mt-12 text-row text-ink">{t("housesHere")}</h2>
      {houses.length === 0 ? (
        <p className="mt-3 text-body text-muted">{t("noHouses")}</p>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-x-(--explore-gap) gap-y-8 sm:grid-cols-2 split:grid-cols-4">
          {houses.map((stay) => (
            <li key={stay.id} className="min-w-0">
              <MyHouseTile stay={stay} href={`/house/${stay.slug}`} />
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-small text-muted">{label}</dt>
      <dd className="text-body text-ink">{value}</dd>
    </div>
  );
}
