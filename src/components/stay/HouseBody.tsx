"use client";

// The House page under the hero (CLAUDE.md "House-Detailseite – Inhalt in zwei Spalten"): left the content – "{Host} says" · Who fits ·
// The place · House rules –, right the cost card (sticky from 1024px, phones directly after the crew). The capsule stays the ONE action:
// the card has no button of its own.
import { AirVent, Cake, CalendarDays, MapPin, Car, CigaretteOff, CircleCheck, Clock, House as HouseIcon, Info, Lock, Search, CookingPot, Images, Languages, Laptop, Moon, PartyPopper, PawPrint, Sparkles, Users, Utensils, Video, WashingMachine, Waves, Wifi, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Img } from "@/components/ui/Img";
import { PlatformIcon } from "@/components/ui/PlatformIcon";
import { getPlatform } from "@/lib/platforms";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { profilePhotoFor } from "@/lib/privacy";
import { PhotoLightbox } from "./PhotoLightbox";
import { HouseRooms } from "./HouseRooms";
import { HostOffersCard } from "./HouseDesktop";
import { useViewerPrice, useViewerPriceParts } from "@/components/ui/PriceLine";
import { useTaxonName } from "@/components/creator/TaxonomySteps";
import { useIntoName } from "@/components/profile/IntoSkills";
import { accommodationOf } from "@/config/accommodation";
import { useFormat } from "@/i18n/format";
import { crewInterests, isInto, type IntoKey } from "@/lib/crewProfile";
import { cardCoverOf } from "@/lib/covers/getHouseCover";
import { interestsOf, isActivity } from "@/lib/data/taxonomy";
import { joinModeOf } from "@/lib/houseModel";
import { memberStage } from "@/lib/joinFlow";
import { canSeePlaceUrl } from "@/lib/placeAccess";
import { isExternalHouse } from "@/lib/pricing";
import { cardPlaceSourceOf, placeStatusOf } from "@/lib/placeStatus";
import { crewMixOf, spotsBySide } from "@/lib/crewMix";
import { SimpuloO } from "@/components/ui/SuggestedTab";
import { CrewMixIcon } from "@/components/ui/CrewMixIcon";
import { crewInOf, getCrew, isCrewMember, useStore } from "@/lib/store";
import { useFormatLocale } from "@/i18n/formatLocale";
import { useFormatCredit } from "@/components/formats/useFormatCredit";
import { extraHue, HOUSE_EXTRAS, isHouseExtra } from "@/config/houseExtras";
import { lifestyleOf } from "@/lib/houseModel";
import type { Stay, User } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";
import { cn, firstName, housePhotos, languageCode, openSpots, stayNights } from "@/lib/utils";

/** The cost card's sticky top: the head row with the capsule, plus 24px. */
export const COST_CARD_TOP = "lg:top-[calc(var(--band-h)+var(--float-top-h)+44px)]";

/** "{Jannik} says": the host's photo and the About text as a quiet, larger quote. */
/**
 * The facts at a glance (CLAUDE.md "House-Seite – Übersicht"): four equal tiles in the card tone under the title – When · Price · Spots ·
 * Crew, each a small label over a big value and a grey line. The price is the capsule's (useViewerPrice → getHousePrice), the spots the
 * capsule's count, the crew its languages and ages.
 */
export function HouseFacts({ stay, crew, className }: { stay: Stay; crew: User[]; className?: string }) {
  const t = useTranslations("house.page.body.facts");
  const format = useFormat();
  const locale = useFormatLocale();
  const store = useStore();
  const price = useViewerPrice(stay);
  const inCrew = crewInOf(store, stay);
  const left = Math.max(0, Math.min(openSpots(stay), stay.spotsTotal - inCrew));
  const day = (iso: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
  const when = stay.datesOpen || !stay.startDate || !stay.endDate ? format.stayDates(stay) : `${day(stay.startDate)} → ${day(stay.endDate)}`;
  const nights = stayNights(stay);
  // Languages as short codes ("DE · EN"): the House's own (ISO codes), else what the crew speaks (names → codes).
  const codes = [...new Set([...(stay.languages ?? []), ...(stay.language ? [stay.language] : []), ...(stay.languages?.length || stay.language ? [] : crew.flatMap((u) => u.languages))].map((l) => (l.length <= 3 ? l : languageCode(l)) ?? "").filter(Boolean).map((c) => c.toUpperCase()))].slice(0, 3);
  const ages = crew.map((u) => u.age).filter((a): a is number => typeof a === "number" && a > 0);
  const range = stay.ageRange ?? (ages.length ? { min: Math.min(...ages), max: Math.max(...ages) } : null);
  const facts = [
    { key: "when", label: t("when"), value: when, line: stay.datesOpen ? t("datesWithCrew") : nights > 0 ? format.nights(nights) : null },
    { key: "price", label: t("price"), value: price.amount ?? price.label, line: price.amount ? (price.estimated ? t("perPersonEstimate") : t("perPerson")) : null },
    { key: "spots", label: t("spots"), value: left > 0 ? t("free", { left, total: stay.spotsTotal }) : t("full"), line: t("in", { count: inCrew }) },
    { key: "crew", label: t("crew"), value: codes.length ? codes.join(" · ") : "–", line: range ? (range.min === range.max ? String(range.min) : `${range.min}–${range.max}`) : null },
  ];
  return (
    <dl data-house-facts className={cn("grid grid-cols-2 gap-2 xl:grid-cols-4", className)}>
      {facts.map((f) => (
        <div key={f.key} data-fact={f.key} className="flex min-w-0 flex-col gap-0.5 rounded-2xl bg-(--group-bg) p-3">
          <dt className="text-caption font-semibold text-muted">{f.label}</dt>
          <dd className="truncate text-body-lg font-semibold tabular-nums text-ink" title={f.value}>
            {f.value}
          </dd>
          {f.line && <dd className="truncate text-small text-muted">{f.line}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function HostSays({ stay, host }: { stay: Stay; host?: User }) {
  const t = useTranslations("house.page.body");
  const store = useStore();
  const who = host ?? store.users.find((u) => u.id === stay.hostId);
  const why = stay.whyText.trim();
  if (!why || !who) return null;
  return (
    <section data-house-host-says aria-labelledby="house-host-says" className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <PersonPhoto src={who.photos[0]} alt="" name={who.name} size={48} className="size-12 shrink-0" />
        <h2 id="house-host-says" className="text-h3 text-ink">
          {t("hostSays", { name: firstName(who) })}
        </h2>
      </div>
      <span aria-hidden style={{ color: ACCENT_INK }} className="-mb-5 text-display leading-none">“</span>
      <blockquote className="whitespace-pre-line text-body-lg leading-[1.6] text-ink [text-wrap:pretty]">{why}</blockquote>
    </section>
  );
}

/** Activity → the crew's own words that belong to it (an "into" key of the profile). */
const INTO_OF_ACTIVITY: Record<string, IntoKey[]> = { food: ["food", "cooking"], fitness: ["fitness", "gym"], adventure: ["adventure", "outdoor"], nightlife: ["nightlife", "music"], culture: ["culture", "reading", "music"] };

/**
 * What the crew is into – only what fits the House (its activities and words): "Surf" never on a Berlin city House. No counts, each once.
 */
function crewLikes(stay: Stay, crew: readonly User[]): IntoKey[] {
  const own = [...(stay.activities ?? []), ...(stay.into ?? []), ...interestsOf(stay.interests ?? [])].map((k) => k.toLowerCase());
  const fits = new Set<string>();
  for (const k of own) {
    if (isInto(k)) fits.add(k);
    for (const x of INTO_OF_ACTIVITY[k] ?? []) fits.add(x);
  }
  return [...new Set(crewInterests(crew, 12).map((c) => c.key))].filter((k) => fits.has(k)).slice(0, 6);
}

/** "Who fits": who the host looks for (the line and the House's people), women only, the languages, the ages – and what the crew likes. */
export function WhoFits({ stay, crew }: { stay: Stay; crew: User[] }) {
  const t = useTranslations("house.page.body");
  const taxon = useTaxonName();
  const intoName = useIntoName();
  const format = useFormat();
  const looking = stay.lookingForText.trim();
  const people = (stay.people ?? []).filter((k) => k !== "open");
  const langs = [...new Set([...(stay.languages ?? []), ...(stay.language ? [stay.language] : [])].map((l) => format.language(l)).filter(Boolean))];
  const likes = crewLikes(stay, crew);
  const chips: { key: string; icon?: LucideIcon; label: string }[] = [
    ...people.map((k) => ({ key: `p-${k}`, label: taxon(k) })),
    ...(stay.who === "women" ? [{ key: "women", label: t("womenOnly") }] : []),
    ...(langs.length > 0 ? [{ key: "langs", icon: Languages, label: `${t("speaks")} ${langs.join(", ")}` }] : []),
    ...(stay.ageRange ? [{ key: "ages", icon: Cake, label: t("ages", { min: stay.ageRange.min, max: stay.ageRange.max }) }] : []),
  ];
  if (!looking && chips.length === 0 && likes.length === 0) return null;
  return (
    <section data-house-who-fits aria-labelledby="house-who-fits" className="flex flex-col gap-4">
      <h2 id="house-who-fits" className="text-h3 text-ink">
        {t("whoFits")}
      </h2>
      {looking && (
        <p className="text-body-lg text-ink">
          <span className="text-muted">{t("lookingFor")}: </span>
          {looking}
        </p>
      )}
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {chips.map(({ key, icon: Icon, label }) => (
            <li key={key} className="panel-cap cursor-default">
              {Icon && <Icon aria-hidden className="size-4" strokeWidth={1.75} />}
              {label}
            </li>
          ))}
        </ul>
      )}
      {likes.length > 0 && (
        <div data-crew-likes className="flex flex-col gap-2">
          <h3 className="text-small text-muted">{t("crewLikes")}</h3>
          <ul className="flex flex-wrap gap-2">
            {likes.map((k) => (
              <li key={k} className="panel-cap cursor-default">
                {isActivity(k) ? taxon(k) : intoName(k)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const AMENITY_ICON: Record<NonNullable<Stay["amenities"]>[number], LucideIcon> = { wifi: Wifi, ac: AirVent, washer: WashingMachine, kitchen: CookingPot, pool: Waves, workspace: Laptop, parking: Car };

/**
 * The place's photos only: a Simpulo Place's own, else the host's own photos of the place (photoInfo "own" – never an area or listing picture)
 * without the cover (it stands in the hero) and never a portrait (no /mock/users/, no person's face photo).
 */
function placePhotosOf(stay: Stay, place: { photos: string[] } | undefined, users: readonly User[]): string[] {
  const faces = new Set(users.map((u) => u.photos[0]).filter(Boolean));
  const cover = cardCoverOf(stay)?.src;
  const source = place?.photos.length ? place.photos : housePhotos(stay).filter((src) => (stay.photoInfo?.[src]?.source ?? "own") === "own");
  return [...new Set(source)].filter((src) => src !== cover && !src.includes("/mock/users/") && !faces.has(src));
}

/** "The place": kind · spots · area, the amenities as icons, the photos as a grid (one large, two small) with "All photos", the rooms. */
export function PlaceDetails({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.body");
  const tDetail = useTranslations("house.page.detail");
  const tPlace = useTranslations("house.page.detail.placeLine");
  const tAmen = useTranslations("house.page.detail.place.amenities");
  const tHero = useTranslations("house.page.placeHero");
  const store = useStore();
  const hydrated = useHydrated();
  const [open, setOpen] = useState<number | null>(null);
  const place = store.places.find((p) => p.id === (stay.simpuloPlaceId ?? stay.placeId));
  const url = stay.listing?.url ?? stay.accommodationLink ?? stay.placeChoice?.url ?? null;
  const member = hydrated && canSeePlaceUrl(stay, store.currentUserId, store.joinRequests);
  const city = stay.location.city || stay.city || stay.region.split(",")[0];
  const area = stay.location.area ? `${stay.location.area}, ${city}` : city;
  const kind = accommodationOf(stay.accommodationType);
  const facts = [kind ? kind.type.label.charAt(0).toUpperCase() + kind.type.label.slice(1) : tPlace("kindOpen"), stay.spotsTotal > 0 ? tPlace("spots", { count: stay.spotsTotal }) : null, area].filter(Boolean);
  // An outside House (a listing link): no gallery – a compact card instead (CLAUDE.md "Externe Houses – ein Bild, Link-Sichtbarkeit").
  const external = isExternalHouse(stay);
  const photos = external ? [] : placePhotosOf(stay, place, store.users);
  const amenities = stay.amenities ?? [];
  const chosen = Boolean(place || url || stay.accommodationType);
  return (
    <section data-house-place aria-labelledby="house-place-details" className="flex flex-col gap-4">
      <h2 id="house-place-details" className="text-h3 text-ink">
        {tDetail("placeTitle")}
      </h2>
      <p className="text-body-lg text-ink">{place ? `${place.name} · ${facts.slice(1).join(" · ")}` : facts.join(" · ")}</p>
      {amenities.length > 0 && (
        <ul aria-label={t("amenities")} className="flex flex-wrap gap-x-5 gap-y-2">
          {amenities.map((a) => {
            const Icon = AMENITY_ICON[a];
            return (
              <li key={a} className="flex items-center gap-2 text-body text-ink">
                <Icon aria-hidden className="size-5 text-muted" strokeWidth={1.75} />
                {tAmen(a)}
              </li>
            );
          })}
        </ul>
      )}
      {photos.length > 0 && (
        <div data-place-gallery className={cn("grid gap-2 overflow-hidden rounded-(--card-radius)", photos.length >= 3 ? "aspect-[3/2] grid-cols-3 grid-rows-2" : photos.length === 2 ? "aspect-[2/1] grid-cols-2" : "aspect-[3/2]")}>
          {photos.slice(0, 3).map((src, i) => (
            <button key={src} type="button" onClick={() => setOpen(i)} aria-label={t("allPhotos", { count: photos.length })} className={cn("relative overflow-hidden bg-(--fill)", photos.length >= 3 && i === 0 && "col-span-2 row-span-2")}>
              <Img src={src} alt="" fill sizes={i === 0 ? "(min-width: 1024px) 520px, 66vw" : "(min-width: 1024px) 260px, 33vw"} loading="lazy" className="object-cover transition-transform duration-200 hover:scale-[1.02]" />
            </button>
          ))}
        </div>
      )}
      {photos.length > 1 && (
        <button type="button" onClick={() => setOpen(0)} className="inline-flex w-fit items-center gap-2 text-small font-semibold text-ink underline-offset-2 hover:underline">
          <Images aria-hidden className="size-4" />
          {t("allPhotos", { count: photos.length })}
        </button>
      )}
      {external && url && <ExternalPlaceCard stay={stay} url={url} facts={facts as string[]} member={member} />}
      <HouseRooms stay={stay} nested />
      {!chosen && <p className="text-body text-muted">{t("placeNotChosen")}</p>}
      {url && !place && !external && (member ? (
        <a href={url} target="_blank" rel="noreferrer" className="w-fit text-small font-semibold text-ink underline underline-offset-2">
          {tHero("viewListing")}
        </a>
      ) : (
        <p data-listing-after className="text-small text-muted">{t("listingAfterYes")}</p>
      ))}
      <PhotoLightbox photos={photos} index={open} onIndexChange={setOpen} onClose={() => setOpen(null)} alt={stay.title} />
    </section>
  );
}

/**
 * An outside House's place as one compact card: type · spots · area, the site it's listed on (from the link's domain only – the page itself
 * is never fetched), booked or not yet, and the link – for the crew (or everyone, when the host made it public), else a lock line.
 */
function ExternalPlaceCard({ stay, url, facts, member }: { stay: Stay; url: string; facts: string[]; member: boolean }) {
  const t = useTranslations("house.page.body.external");
  // The platform from the link's domain only (lib/platforms) – the site is never fetched for its content.
  const platform = getPlatform(url);
  const booked = placeStatusOf(stay) === "booked";
  return (
    <div data-external-place className="flex flex-col gap-3 rounded-(--card-radius) bg-(--group-bg) p-5">
      <p className="flex items-center gap-2 text-body font-semibold text-ink">
        <PlatformIcon url={url} size={16} />
        <span className="min-w-0">{[...facts, ...(platform ? [platform.name] : [])].join(" · ")}</span>
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-small text-muted">
        <span className="inline-flex items-center gap-1.5">
          {booked ? <CircleCheck aria-hidden className="size-4" strokeWidth={1.75} /> : <Clock aria-hidden className="size-4" strokeWidth={1.75} />}
          {booked ? t("booked") : t("notBooked")}
        </span>
      </div>
      {member ? (
        // After the yes (or a public link): the site's favicon is fine here – only the group sees it (CLAUDE.md "Unterkunfts-Status auf Karten").
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex h-10 w-fit items-center gap-2 rounded-full bg-ink px-4 text-small font-semibold text-inverse transition-colors hover:bg-ink/85">
          <span className="grid size-5 place-items-center rounded-full bg-plate">
            <PlatformIcon url={url} size={14} />
          </span>
          {t("view")}
        </a>
      ) : (
        <p data-listing-after className="inline-flex items-center gap-1.5 text-small text-muted">
          <Lock aria-hidden className="size-4" strokeWidth={1.75} />
          {t("locked")}
        </p>
      )}
    </div>
  );
}

/** A rule's icon from its words – quiet hours, smoking, guests, tidy, pets, filming, parties, food; else a check. */
function ruleIcon(rule: string): LucideIcon {
  const r = rule.toLowerCase();
  if (/quiet|noise|loud|sleep|night|22|23/.test(r)) return Moon;
  if (/smok|cigar|vap/.test(r)) return CigaretteOff;
  if (/film|camera|stream|record/.test(r)) return Video;
  if (/guest|friend|visitor|overnight/.test(r)) return Users;
  if (/clean|tidy|dish|mess/.test(r)) return Sparkles;
  if (/pet|dog|cat/.test(r)) return PawPrint;
  if (/party|parties/.test(r)) return PartyPopper;
  if (/cook|food|kitchen|fridge|meal/.test(r)) return Utensils;
  return CircleCheck;
}

/** "House rules": each rule with a small icon, no bullets. None, no section. */
export function HouseRulesList({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.detail");
  const rules = (stay.houseRules ?? []).map((r) => r.trim()).filter(Boolean);
  if (rules.length === 0) return null;
  return (
    <section data-house-rules aria-labelledby="house-rules" className="flex flex-col gap-4">
      <h2 id="house-rules" className="text-h3 text-ink">
        {t("rulesTitle")}
      </h2>
      <ul className="flex flex-col gap-3">
        {rules.map((r) => {
          const Icon = ruleIcon(r);
          return (
            <li key={r} className="flex items-start gap-3 text-body-lg text-ink">
              <Icon aria-hidden style={{ color: ACCENT_INK }} className="mt-1 size-5 shrink-0" strokeWidth={1.75} />
              <span>{r}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * The cost card (sticky from 1024px): "Your share" – the SAME number as the capsule (useViewerPriceParts → housePricePerPerson) with "at x of x
 * people", "What's included" folded (rent · Simpulo service, adding up to it), the four steps, a short note. No button – the capsule acts.
 */
export function CostCard({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.body.cost");
  const tDetail = useTranslations("house.page.detail");
  const store = useStore();
  const hydrated = useHydrated();
  const parts = useViewerPriceParts(stay);
  const fallback = useViewerPrice(stay);
  const me = hydrated ? store.currentUserId : null;
  const inside = me !== null && (me === stay.hostId || isCrewMember(store, stay, me));
  const freeToAsk = !inside && memberStage(store, stay, me) === null;
  const open = joinModeOf(stay) === "open";
  const fixedRooms = Boolean(stay.roomPlan?.length || stay.simpuloPlaceId);
  const steps = [open ? t("steps.join") : t("steps.request"), ...(open ? [] : [t("steps.yes")]), t("steps.pay"), t("steps.moveIn")];
  return (
    <section data-house-cost-card aria-labelledby="house-cost" className="flex flex-col gap-5 rounded-(--card-radius) bg-(--group-bg) p-6">
      <div className="flex flex-col gap-1">
        <h2 id="house-cost" className="text-small text-muted">
          {t("title")}
        </h2>
        <p className="flex flex-wrap items-baseline gap-x-1.5 text-h2 font-semibold tabular-nums text-ink">
          {parts?.from && <span className="text-body font-normal text-muted">{t("from")}</span>}
          {parts ? parts.total : fallback.label}
          {parts?.estimated && <span className="text-small font-medium text-muted">{t("estimate")}</span>}
        </p>
        {stay.spotsTotal > 0 && <p data-price-at-crew className="text-small text-muted">{t("atCrew", { count: stay.spotsTotal })}</p>}
        {parts?.cap && <p className="text-small text-muted">{t("never", { price: parts.cap })}</p>}
      </div>
      <HostOffersCard stay={stay} nested />
      <div className="flex flex-col gap-3">
        <h3 className="text-small font-semibold text-ink">{t("stepsTitle")}</h3>
        <ol className="flex flex-col gap-2.5">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3 text-body text-ink">
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-(--fill) text-small font-semibold tabular-nums text-ink">
                {i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      </div>
      {(!fixedRooms || stay.simpuloPlaceId || freeToAsk) && (
        <div className="flex flex-col gap-1 text-small text-muted">
          {/* CLAUDE.md "Zimmer-Logik vereinfacht": outside Houses – the same price, rooms drawn; a Simpulo Place – the room is picked when joining. */}
          {stay.simpuloPlaceId ? <p>{t("roomsNotePlace")}</p> : !fixedRooms && <p>{t("roomsNote")}</p>}
          {freeToAsk && <p>{tDetail("payAfter")}</p>}
        </div>
      )}
    </section>
  );
}

/** The cover's colour (--house-accent, set on the House page) pulled toward the text colour – readable as an icon on light and dark. */
const ACCENT_INK = "color-mix(in oklab, var(--house-accent, var(--text-muted)) 60%, var(--text))";

/**
 * The place under the title line (CLAUDE.md "House-Seite – Unterkunft und Eigenschaften"), from cardPlaceSourceOf: an outside listing – the
 * link's favicon (16px, through our server's /api/favicon, a house icon if it fails) + "Place set · Airbnb" (the site's name from the domain
 * only, the page is never fetched); an own place without a link – the house icon + "Place set"; a Simpulo Place – the orange "o" + "Simpulo
 * Place"; none – a magnifier + "Still looking for a place".
 */
export function PlaceStatusLine({ stay, large = false }: { stay: Stay; /** In the facts panel: an 18px icon and body text */ large?: boolean }) {
  const t = useTranslations("house.page.placeStatus");
  const source = cardPlaceSourceOf(stay);
  const url = stay.listing?.url ?? stay.accommodationLink;
  // The platform from the link's domain (lib/platforms): its local icon, else the favicon service, else the house icon.
  const platform = getPlatform(url);
  const booked = placeStatusOf(stay) === "booked";
  const icon = large ? "size-[18px] shrink-0" : "size-4 shrink-0";
  // An unknown domain says "Own site", never the domain itself.
  const platformName = platform ? (platform.id ? platform.name : t("ownSite")) : null;
  const house = <HouseIcon aria-hidden className={icon} strokeWidth={1.75} />;
  return (
    <p data-place-status={source ?? "none"} className={cn("flex items-center", large ? "gap-3 text-body text-muted" : "gap-2 text-small text-muted")}>
      {source === "simpulo" ? (
        <>
          <SimpuloO size={16} className={cn(icon, "text-signal")} />
          <span className="font-semibold text-ink">{t("simpulo")}</span>
        </>
      ) : source === "external" ? (
        <>
          {url ? <PlatformIcon url={url} size={large ? 18 : 16} /> : house}
          <span>
            <span className="font-semibold text-ink">{booked ? t("booked") : t("set")}</span>
            {platformName && <> · {platformName}</>}
          </span>
        </>
      ) : (
        <>
          <Search aria-hidden className={icon} strokeWidth={1.75} />
          <span>{t("looking")}</span>
        </>
      )}
    </p>
  );
}

/**
 * ONE line of the House's properties with icons (CLAUDE.md "House-Seite – Unterkunft und Eigenschaften"): the crew mix ("Men only",
 * "Balanced mix · 1 spot left for women, 1 for men") and "Content house" with an ⓘ holding its sentence. Nothing to say, no line.
 * The genders of who's in only count, never show.
 */
export function PropertiesLine({ stay }: { stay: Stay }) {
  const t = useTranslations("house.crewMix");
  const tModel = useTranslations("house.model");
  const store = useStore();
  const mix = crewMixOf(stay);
  if (mix === "open" && !stay.contentHouse) return null;
  const sides = spotsBySide(stay, getCrew(store, stay).map((u) => u.gender));
  return (
    <p data-house-properties className="flex flex-wrap items-center gap-x-5 gap-y-1 text-small text-muted">
      {mix !== "open" && (
        <span data-crew-mix={mix} className="inline-flex items-center gap-2">
          <CrewMixIcon mix={mix} className="size-4 shrink-0" />
          <span>
            <span className="font-semibold text-ink">{t(`label.${mix}`)}</span>
            {mix === "balanced" && sides.women + sides.men > 0 && <> · {t("left", sides)}</>}
          </span>
        </span>
      )}
      {stay.contentHouse && (
        <span data-content-house className="inline-flex items-center gap-2">
          <Video aria-hidden className="size-4 shrink-0" />
          <span className="font-semibold text-ink">{tModel("contentHouse")}</span>
          <button type="button" aria-label={tModel("contentHouseNote")} data-tooltip-info={tModel("contentHouseNote")} className="grid size-5 place-items-center rounded-full text-muted hover:text-ink">
            <Info aria-hidden className="size-3.5" />
          </button>
        </span>
      )}
    </p>
  );
}

/**
 * The host's line (CLAUDE.md "House-Seite: Karten schlichter + Tiefe"): a small avatar (24px), the first name and the "Why this House?"
 * sentence in body size – one line, at most two; no quote marks, no quote style. Optional (at most WHY_MAX characters); empty, no block.
 */
export function HostQuote({ stay, host }: { stay: Stay; host?: User }) {
  const store = useStore();
  const who = host ?? store.users.find((u) => u.id === stay.hostId);
  const why = stay.whyText.trim();
  if (!why || !who) return null;
  return (
    <p data-house-host-says className="flex min-w-0 items-start gap-2.5 text-body text-ink">
      <PersonPhoto src={profilePhotoFor(store, who, store.currentUserId)} alt="" name={who.name} size={24} className="mt-px size-6 shrink-0" />
      <span className="line-clamp-2 min-w-0 [text-wrap:pretty]">
        <span className="font-semibold">{firstName(who)}</span> <span className="text-muted">·</span> {why}
      </span>
    </p>
  );
}

/** A section's small heading in the details' left column. */
const DETAIL_HEAD = "text-body font-semibold text-ink";
/** A capsule of the left column (extras, rules): a light tint of its own hue, the text ink – readable light and dark. */
const TINT_CAP = "inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 py-1.5 text-nav text-ink";
/** A hue's soft ground (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten"): its --card-icon-* token, 14 % over the page – not grey. */
const hueSoft = (hue: string) => `color-mix(in oklab, var(--card-icon-${hue}) 14%, var(--bg))`;
/** "For you, if …" folds after two lines when it's longer than this. */
const FOR_YOU_FOLD = 120;

/** A rule's hue from its words – the same keywords as its icon (quiet indigo, smoking pink, filming blue, guests teal, tidy and pets green). */
function ruleHue(rule: string): string {
  const r = rule.toLowerCase();
  if (/quiet|noise|loud|sleep|night|22|23/.test(r)) return "indigo";
  if (/smok|cigar|vap|party|parties/.test(r)) return "pink";
  if (/film|camera|stream|record/.test(r)) return "blue";
  if (/guest|friend|visitor|overnight|cook|food|kitchen|fridge|meal/.test(r)) return "teal";
  if (/clean|tidy|dish|mess|pet|dog|cat/.test(r)) return "green";
  return "indigo";
}

/**
 * The details' left column (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten"), under the host's quote: "For you, if …" (two lines,
 * "More" opens the rest), "Extras" and "House rules" – capsules with a coloured icon on a light tint of its own hue. An empty block is left out.
 */
export function HouseDetailsLeft({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.body.rows");
  const tExtras = useTranslations("house.extras");
  const taxon = useTaxonName();
  const [open, setOpen] = useState(false);
  const people = (stay.people ?? []).filter((k) => k !== "open");
  const looking = stay.lookingForText.trim() || people.map(taxon).join(", ");
  const folds = looking.length > FOR_YOU_FOLD;
  const extras = (stay.houseExtras ?? []).filter(isHouseExtra);
  const rules = (stay.houseRules ?? []).map((r) => r.trim()).filter(Boolean);
  return (
    <div data-house-details-left className="flex flex-col gap-8">
      {looking && (
        <section data-row="for-you" className="flex flex-col gap-2">
          <h2 className={DETAIL_HEAD}>{t("forYou")}</h2>
          <p className={cn("max-w-[60ch] text-body-lg text-ink [text-wrap:pretty]", folds && !open && "line-clamp-2")}>{looking}</p>
          {folds && (
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-fit text-small font-semibold text-ink underline-offset-4 hover:underline">
              {open ? t("less") : t("more")}
            </button>
          )}
        </section>
      )}
      {extras.length > 0 && (
        <section data-row="extras" className="flex flex-col gap-3">
          <h2 className={DETAIL_HEAD}>{t("extras")}</h2>
          <ul className="flex flex-wrap gap-2">
            {extras.map((k) => {
              const Icon = HOUSE_EXTRAS[k].icon;
              return (
                <li key={`${stay.id}-${k}`} data-extra={k} style={{ backgroundColor: hueSoft(HOUSE_EXTRAS[k].hue) }} className={TINT_CAP}>
                  <Icon aria-hidden style={{ color: extraHue(k) }} className="size-4 shrink-0" strokeWidth={1.75} />
                  {tExtras(k)}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {rules.length > 0 && (
        <section data-row="rules" className="flex flex-col gap-3">
          <h2 className={DETAIL_HEAD}>{t("rules")}</h2>
          <ul className="flex flex-wrap gap-2">
            {rules.map((r, i) => {
              const Icon = ruleIcon(r);
              const hue = ruleHue(r);
              return (
                <li key={`${stay.id}-${i}`} style={{ backgroundColor: hueSoft(hue) }} className={TINT_CAP}>
                  <Icon aria-hidden style={{ color: `var(--card-icon-${hue})` }} className="size-4 shrink-0" strokeWidth={1.75} />
                  {r}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}


/** One tile of the facts panel: a coloured icon on top, at most two short lines under it. */
function FactTile({ id, icon, lines, extra }: { id: string; icon: ReactNode; lines: (string | ReactNode | null)[]; extra?: ReactNode }) {
  const shown = lines.filter(Boolean).slice(0, 2);
  return (
    <li data-fact={id} className="flex min-w-0 flex-col gap-2 rounded-2xl bg-(--group-bg) p-4">
      <span className="flex items-center justify-between gap-2">
        {icon}
        {extra}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        {shown.map((l, i) => (
          <span key={`${id}-${i}`} className={cn("min-w-0 [overflow-wrap:anywhere]", i === 0 ? "text-body font-semibold text-ink" : "text-small text-muted")}>
            {l}
          </span>
        ))}
      </span>
    </li>
  );
}

/**
 * The facts panel (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten"): a two-column grid of tiles (about 440px), each a coloured icon on
 * top and at most two short lines – When · Where · the place (the platform's icon, type · spots, the status or the lock) · languages · ages ·
 * the crew mix · Content house ⓘ · the vibe. A tile without anything to say is left out. Sticky from 1024px under the capsule.
 */
export function HouseFactsPanel({ stay, className }: { stay: Stay; className?: string }) {
  const t = useTranslations("house.page.body.rows");
  const tBody = useTranslations("house.page.body");
  const tExt = useTranslations("house.page.body.external");
  const tPlace = useTranslations("house.page.detail.placeLine");
  const tStatus = useTranslations("house.page.placeStatus");
  const tModel = useTranslations("house.model");
  const tMix = useTranslations("house.crewMix");
  const format = useFormat();
  const credit = useFormatCredit();
  const store = useStore();
  const hydrated = useHydrated();
  const city = stay.location.city || stay.city || stay.region.split(",")[0];
  const nights = stayNights(stay);
  // The place: type · spots, then the status (Simpulo Place / set or booked · platform / still looking), the link or the lock.
  const place = store.places.find((p) => p.id === (stay.simpuloPlaceId ?? stay.placeId));
  const url = stay.listing?.url ?? stay.accommodationLink ?? stay.placeChoice?.url ?? null;
  const member = hydrated && canSeePlaceUrl(stay, store.currentUserId, store.joinRequests);
  const kind = accommodationOf(stay.accommodationType);
  const source = cardPlaceSourceOf(stay);
  const platform = getPlatform(url ?? undefined);
  const platformName = platform ? (platform.id ? platform.name : tStatus("ownSite")) : null;
  const status = source === "simpulo" ? tStatus("simpulo") : source === "external" ? [placeStatusOf(stay) === "booked" ? tStatus("booked") : tStatus("set"), platformName].filter(Boolean).join(" · ") : tStatus("looking");
  const placeLine = [place ? place.name : kind ? kind.type.label.charAt(0).toUpperCase() + kind.type.label.slice(1) : tPlace("kindOpen"), stay.spotsTotal > 0 ? tPlace("spots", { count: stay.spotsTotal }) : null].filter(Boolean).join(" · ");
  const lock =
    url && !place ? (
      member ? (
        <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-ink underline underline-offset-2">
          {tExt("view")}
        </a>
      ) : (
        <span data-listing-after className="inline-flex items-center gap-1">
          <Lock aria-hidden className="size-3 shrink-0" strokeWidth={1.75} />
          {tExt("locked")}
        </span>
      )
    ) : null;
  const placeIcon = source === "simpulo" ? <SimpuloO size={20} className="size-5 text-signal" /> : source === "external" && url ? <PlatformIcon url={url} size={20} /> : <Search aria-hidden style={{ color: "var(--card-icon-gray)" }} className="size-5" strokeWidth={1.75} />;
  // The vibe: the theme and the lifestyle, each word once ("Social" + "Social" never).
  const vibeWords = [stay.customVibe?.trim() || format.vibe(stay.vibe), tModel(`lifestyles.${lifestyleOf(stay)}.name`)].filter(Boolean);
  const vibe = vibeWords.filter((w, i) => vibeWords.findIndex((x) => x.toLowerCase() === w.toLowerCase()) === i).join(" · ");
  const langs = [...new Set([...(stay.languages ?? []), ...(stay.language ? [stay.language] : [])].map((l) => format.language(l)).filter(Boolean))];
  const ages = stay.ageRange ? tBody("ages", { min: stay.ageRange.min, max: stay.ageRange.max }) : null;
  const mix = crewMixOf(stay);
  const sides = spotsBySide(stay, getCrew(store, stay).map((u) => u.gender));
  const icon = (Icon: LucideIcon, hue: string) => <Icon aria-hidden style={{ color: `var(--card-icon-${hue})` }} className="size-5 shrink-0" strokeWidth={1.75} />;
  return (
    <aside aria-label={t("facts")} data-house-facts-panel className={cn("flex flex-col", className)}>
      <ul className="grid grid-cols-2 gap-3">
        <FactTile id="when" icon={icon(CalendarDays, "indigo")} lines={[format.stayDates(stay), !stay.datesOpen && nights > 0 ? format.nights(nights) : null]} />
        <FactTile id="where" icon={icon(MapPin, "teal")} lines={[stay.location.area || city, stay.location.area ? city : null]} />
        <FactTile id="place" icon={placeIcon} lines={[placeLine, lock ?? status]} />
        {(langs.length > 0 || ages) && <FactTile id="people" icon={icon(Languages, "blue")} lines={[langs.join(", ") || ages, langs.length > 0 ? ages : null]} />}
        {mix !== "open" && <FactTile id="mix" icon={<CrewMixIcon mix={mix} className="size-5 shrink-0 text-(--card-icon-pink)" />} lines={[tMix(`label.${mix}`), mix === "balanced" && sides.women + sides.men > 0 ? tMix("left", sides) : null]} />}
        {stay.contentHouse && (
          <FactTile
            id="content"
            icon={icon(Video, "green")}
            lines={[tModel("contentHouse")]}
            extra={
              <button type="button" aria-label={tModel("contentHouseNote")} data-tooltip-info={tModel("contentHouseNote")} className="grid size-6 place-items-center rounded-full text-muted hover:text-ink">
                <Info aria-hidden className="size-4" />
              </button>
            }
          />
        )}
        {vibe && <FactTile id="vibe" icon={<Sparkles aria-hidden style={{ color: ACCENT_INK }} className="size-5 shrink-0" strokeWidth={1.75} />} lines={[vibe, stay.formatHostId ? credit(stay.formatHostId) : null]} />}
      </ul>
    </aside>
  );
}
