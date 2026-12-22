"use client";

// The House page under the hero (CLAUDE.md "House-Detailseite – Inhalt in zwei Spalten"): left the content – "{Host} says" · Who fits ·
// The place · House rules –, right the cost card (sticky from 1024px, phones directly after the crew). The capsule stays the ONE action:
// the card has no button of its own.
import { AirVent, Cake, Car, CigaretteOff, CircleCheck, CookingPot, Images, Languages, Laptop, Moon, PartyPopper, PawPrint, Sparkles, Users, Utensils, Video, WashingMachine, Waves, Wifi, ChevronDown, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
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
import { isCrewMember, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";
import { cn, firstName, housePhotos } from "@/lib/utils";

/** The cost card's sticky top: the head row with the capsule, plus 24px. */
export const COST_CARD_TOP = "lg:top-[calc(var(--band-h)+var(--float-top-h)+44px)]";

/** "{Jannik} says": the host's photo and the About text as a quiet, larger quote. */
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
        <h2 id="house-host-says" className="text-subhead text-ink">
          {t("hostSays", { name: firstName(who) })}
        </h2>
      </div>
      <blockquote className="whitespace-pre-line text-lead text-ink [text-wrap:pretty]">“{why}”</blockquote>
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
      <h2 id="house-who-fits" className="text-subhead text-ink">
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
  const photos = placePhotosOf(stay, place, store.users);
  const amenities = stay.amenities ?? [];
  const chosen = Boolean(place || url || stay.accommodationType);
  return (
    <section data-house-place aria-labelledby="house-place" className="flex flex-col gap-4">
      <h2 id="house-place" className="text-subhead text-ink">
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
      <HouseRooms stay={stay} nested />
      {!chosen && <p className="text-body text-muted">{t("placeNotChosen")}</p>}
      {url && !place && (member ? (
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
      <h2 id="house-rules" className="text-subhead text-ink">
        {t("rulesTitle")}
      </h2>
      <ul className="flex flex-col gap-3">
        {rules.map((r) => {
          const Icon = ruleIcon(r);
          return (
            <li key={r} className="flex items-start gap-3 text-body-lg text-ink">
              <Icon aria-hidden className="mt-1 size-5 shrink-0 text-muted" strokeWidth={1.75} />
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
      {parts && (
        <details className="group rounded-2xl bg-(--fill) px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between text-small font-semibold text-ink">
            {t("included")}
            <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-small">
            <dt className="text-muted">{t("rent")}</dt>
            <dd className="text-right tabular-nums text-ink">{parts.rent}</dd>
            {parts.service && (
              <>
                <dt className="text-muted">{t("service")}</dt>
                <dd className="text-right tabular-nums text-ink">{parts.service}</dd>
              </>
            )}
          </dl>
          <p className="mt-2 text-small text-muted">{t("serviceWhy")}</p>
        </details>
      )}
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
      {(!fixedRooms || freeToAsk) && (
        <div className="flex flex-col gap-1 text-small text-muted">
          {!fixedRooms && <p>{t("roomsNote")}</p>}
          {freeToAsk && <p>{tDetail("payAfter")}</p>}
        </div>
      )}
    </section>
  );
}
