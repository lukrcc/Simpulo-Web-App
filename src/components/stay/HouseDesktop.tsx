"use client";

// The public House page from 1100px in the card style (CLAUDE.md "Öffentliche House-Seite im Karten-Stil"): a 4-column grid between
// --page-gutter – columns 1–3 the content, column 4 the sticky join card. On top the photo card (the Explore card with the host in its notch,
// the gallery with "1 / 3" and the heart) and the head beside it; then three cards Host · Crew · The place; then the text in two columns
// (1–2 / 3). The dark strip over the full width is gone – price and actions live in the join card. Phones and tablets keep HouseHero.
import { ArrowRight, ArrowUpRight, Languages, MapPin } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { CrewRow } from "@/components/CrewRow";
import { HouseCard, AreaPhotoLabel } from "@/components/HouseCard";
import { SocialLinks } from "@/components/SocialLinks";
import { CurrencySheet, currencyLabel } from "@/components/layout/CurrencyPicker";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { PlacePreview } from "@/components/ui/PlacePreview";
import { useViewerPrice } from "@/components/ui/PriceLine";
import { useCrewFaceOf } from "@/components/ui/useCrewFaces";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { isVerified } from "@/lib/verification";
import { showsAge } from "@/config/privacy";
import { useFormat } from "@/i18n/format";
import { plainAmount } from "@/lib/currency";
import { houseTypeOf, lifestyleOf, livingOf, offerOf, tagsOf } from "@/lib/houseModel";
import { librarySuggestions, useImageLibrary } from "@/lib/imageLibrary";
import { guestPrice } from "@/lib/pricing";
import { inCommonWith } from "@/lib/profilePrivacy";
import { profileHref } from "@/lib/privacy";
import { crewInOf, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { cn, firstName, openSpots, stayNights } from "@/lib/utils";

/** The card building block: white (dark: the raised surface), the card radius, no line, no shadow. */
const CARD = "rounded-(--card-radius) bg-(--surface) p-6";

interface HouseDesktopProps {
  stay: Stay;
  host?: User;
  crew: User[];
  /** The main action ("Request to join", orange) */
  cta: ReactNode;
  /** "Request with a friend" */
  secondary: ReactNode;
  /** Share and "···" */
  actions: ReactNode;
  /** Lines under the actions (the waitlist, a reserved spot, the women-only notice …) */
  note?: ReactNode;
  notice?: ReactNode;
  /** "Free to request · Pay only after the host says yes · Cancellation rules" */
  showSteps: boolean;
  onRequestWithFriend?: () => void;
  /** The text in two columns: left (1–2) and right (3) */
  left: ReactNode;
  right: ReactNode;
  /** Under the text, columns 1–3 (the rooms, past crews, this place) */
  after?: ReactNode;
}

export function HouseDesktop({ stay, host, crew, cta, secondary, actions, note, notice, showSteps, onRequestWithFriend, left, right, after }: HouseDesktopProps) {
  const t = useTranslations("house.page.desk");
  const tModel = useTranslations("house.model");
  const format = useFormat();
  const living = livingOf(stay);
  const city = stay.location.city || stay.city || stay.region.split(",")[0];
  const place = stay.location.area ? `${stay.location.area}, ${city}` : city;
  const languages = [...new Set([stay.language, ...(stay.languages ?? [])].filter(Boolean).map(format.language))].slice(0, 3);
  return (
    <div data-house-desktop className="page-grid hidden pt-(--section-gap) split:block">
      <div className="grid grid-cols-4 items-start gap-(--card-gap)">
        <div className="col-span-3 flex min-w-0 flex-col gap-(--card-gap)">
          {/* The photo card (column 1) and the head beside it (columns 2–3). */}
          <div className="grid grid-cols-3 gap-(--card-gap)">
            <HouseCard stay={stay} host={host} crew={crew} gallery eager />
            <div className="col-span-2 flex min-w-0 flex-col py-2">
              <div className="flex items-start justify-between gap-4">
                <p className="min-w-0 truncate text-eyebrow uppercase text-muted">
                  {stay.customVibe?.trim() || format.vibe(stay.vibe)} · {tModel(`lifestyles.${lifestyleOf(stay)}.name`)}
                </p>
                {actions}
              </div>
              <h1 id="house-title-desk" className="mt-2 pb-[0.1em] text-hero text-ink [text-wrap:balance]">
                {stay.title}
              </h1>
              <p className="mt-3 text-h3 font-normal text-muted">
                {stay.datesOpen ? `${format.stayDatesLong(stay)} · ${place}` : `${format.stayDatesLong(stay)} · ${format.nights(stayNights(stay))} · ${place}`}
              </p>
              <ul className="mt-5 flex flex-wrap gap-2 text-small font-medium text-ink">
                <li className="rounded-full bg-(--fill) px-3 py-1.5">{tModel(`type.${houseTypeOf(stay)}`)}</li>
                <li className="rounded-full bg-(--fill) px-3 py-1.5">{tModel(`duration.${living.duration}`)}</li>
                <li className="rounded-full bg-(--fill) px-3 py-1.5">{tModel(`room.${living.room}`)}</li>
              </ul>
              <ul className="mt-3 flex flex-wrap items-center gap-2 text-small">
                <li className="rounded-full bg-ink/8 px-3 py-1.5 font-semibold text-ink">{tModel(`lifestyles.${lifestyleOf(stay)}.name`)}</li>
                {tagsOf(stay).map((tag) => (
                  <li key={tag} className="text-muted">
                    #{tag}
                  </li>
                ))}
                {languages.length > 0 && (
                  <li className="ml-1 inline-flex items-center gap-1.5 text-muted">
                    <Languages aria-hidden className="size-3.5" />
                    {languages.join(", ")}
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Host · Crew · The place – the same height. */}
          <div className="grid grid-cols-3 items-stretch gap-(--card-gap)">
            {host ? <HostCard host={host} /> : <div className={CARD} />}
            <CrewCard stay={stay} crew={crew} onRequestWithFriend={onRequestWithFriend} />
            <PlaceCard stay={stay} />
          </div>

          {/* The text: two columns (1–2 / 3), only space between. */}
          <div className="mt-(--section-gap) grid grid-cols-3 gap-x-(--card-gap)">
            <div className="col-span-2 flex min-w-0 flex-col gap-12 pr-8">{left}</div>
            <div className="flex min-w-0 flex-col gap-12">{right}</div>
          </div>
          {after}
        </div>

        {/* The join card: sticky under the header (+16px). */}
        <aside aria-label={t("joinLabel")} className="sticky top-[calc(var(--header-total)+16px)]">
          <JoinCard stay={stay} cta={cta} secondary={secondary} note={note} notice={notice} showSteps={showSteps} />
        </aside>
      </div>
    </div>
  );
}

/** Host: the photo, the name (+ Verified), age · country, the socials, "You both speak …" – the whole card opens the profile. */
function HostCard({ host }: { host: User }) {
  const t = useTranslations("house.page.desk");
  const tTiles = useTranslations("house.page.tiles");
  const format = useFormat();
  const store = useStore();
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const shared = inCommonWith(store, host, store.currentUserId, today).languages;
  const list = (items: string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(items.slice(0, 2));
  return (
    <Link href={profileHref(host.id)} aria-label={tTiles("profile", { name: firstName(host) })} className={cn(CARD, "card-link group relative flex flex-col gap-3")}>
      <ArrowUpRight aria-hidden className="absolute right-5 top-5 size-3.5 text-(--text-tertiary)" />
      <p className="text-small text-muted">{t("hostTitle")}</p>
      <span className="flex items-center gap-3">
        <PersonPhoto src={host.photos[0]} alt="" size={56} className="size-14 shrink-0" />
        <span className="min-w-0">
          <span className="flex items-center gap-1 text-h3 text-ink">
            <span className="truncate">{firstName(host)}</span>
            {host.verified && <VerifiedBadge />}
          </span>
          <span className="block truncate text-small text-muted">{format.ageAndCountry(host, showsAge(host, store.currentUserId))}</span>
        </span>
      </span>
      <SocialLinks user={host} variant="icons" nested />
      <p className="mt-auto flex items-center gap-1.5 text-small text-ink">
        <Languages aria-hidden className="size-3.5 text-muted" />
        {shared.length > 0 ? t("speaksBoth", { languages: list(shared) }) : t("speaks", { languages: list(host.languages ?? []) })}
      </p>
    </Link>
  );
}

/** Crew: "3 spots left · of 5", the faces and the free spots, "Bring a friend" – the one accent surface (the join colour), as before. */
function CrewCard({ stay, crew, onRequestWithFriend }: { stay: Stay; crew: User[]; onRequestWithFriend?: () => void }) {
  const t = useTranslations("house.page.desk");
  const tTiles = useTranslations("house.page.tiles");
  const store = useStore();
  const faceOf = useCrewFaceOf(stay);
  const shown = crew.filter((member) => faceOf(member) !== "hidden");
  const left = Math.max(0, Math.min(openSpots(stay), stay.spotsTotal - crewInOf(store, stay)));
  return (
    <div className="card-spots flex flex-col gap-3 rounded-(--card-radius) p-6">
      <p className="text-small text-ink/75">{t("crewTitle")}</p>
      <p className="text-h2 text-ink">
        {left > 0 ? tTiles("spotsLeft", { count: left }) : tTiles("full")} <span className="text-body font-normal text-ink/75">· {tTiles("of", { total: stay.spotsTotal })}</span>
      </p>
      {/* "Verified ✓" for the crew too (CLAUDE.md "Verifizierung in zwei Stufen") – a count, never an ID. */}
      {shown.some(isVerified) && (
        <p className="flex items-center gap-1.5 text-small text-ink">
          <VerifiedBadge size={14} />
          {t("crewVerified", { count: shown.filter(isVerified).length })}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-end justify-between gap-3">
        <CrewRow stay={stay} crew={shown} size="sm" max={5} hiddenCount={crew.length - shown.length} className="min-w-0 flex-nowrap" />
        {onRequestWithFriend && left >= 2 && (
          <button type="button" onClick={onRequestWithFriend} data-preview-action className="group inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-stage px-3 text-small font-semibold text-on-image">
            {tTiles("bringFriend")}
            <ArrowRight aria-hidden className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * The place. A link to the place (A): its real preview (16:10, title, domain, "View ↗") – never a picture without its link. No link (B): an
 * area photo from the library (labelled "Area photo"), "We'll pick the place together in the House chat." and how many options are proposed.
 */
function PlaceCard({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.desk");
  const store = useStore();
  const library = useImageLibrary();
  const url = stay.listing?.url ?? stay.accommodationLink;
  const where = { city: stay.location.city || stay.city, region: stay.region };
  if (url) {
    const stored = stay.linkPreview && (stay.linkPreview.title || stay.linkPreview.imageUrl) ? { title: stay.linkPreview.title, imageUrl: stay.linkPreview.imageUrl, domain: stay.linkPreview.domain } : null;
    return (
      <section aria-labelledby="place-desk" className={cn(CARD, "flex flex-col gap-3 p-4")}>
        <h2 id="place-desk" className="px-2 pt-2 text-small text-muted">
          {t("placeTitle")}
        </h2>
        <PlacePreview url={url} preview={stored} where={where} lifestyle={lifestyleOf(stay)} fallbackTitle={stay.listing?.title} />
      </section>
    );
  }
  const photo = librarySuggestions(library, where, lifestyleOf(stay))[0];
  // Proposed so far: the crew vote's options and the place proposals in the House chat.
  const thread = store.threads.find((th) => th.type === "house" && th.houseId === stay.id);
  const proposed = (stay.accommodationVote?.options.length ?? 0) + (thread?.messages.filter((m) => m.card?.kind === "place" && !m.card.parentId).length ?? 0);
  return (
    <section aria-labelledby="place-desk" className={cn(CARD, "flex flex-col gap-3 p-4")}>
      <h2 id="place-desk" className="px-2 pt-2 text-small text-muted">
        {t("placeTitle")}
      </h2>
      <span className="relative block aspect-16/10 overflow-hidden rounded-(--card-radius) bg-ink/6">
        {photo ? <Img src={photo.src} alt="" fill sizes="360px" className="object-cover" /> : <MapPin aria-hidden className="absolute inset-0 m-auto size-6 text-muted" />}
        {photo && <AreaPhotoLabel className="absolute bottom-3 left-3" />}
      </span>
      <p className="px-2 text-body text-ink">{t("together")}</p>
      {proposed > 0 && <p className="px-2 pb-2 text-small text-muted">{t("proposed", { count: proposed })}</p>}
    </section>
  );
}

/** The join card: the price large ("est." when estimated), the cap, the viewer's currency with "Change", the two capsules, the way in. */
function JoinCard({ stay, cta, secondary, note, notice, showSteps }: { stay: Stay; cta: ReactNode; secondary: ReactNode; note?: ReactNode; notice?: ReactNode; showSteps: boolean }) {
  const t = useTranslations("house.page.desk");
  const tCommon = useTranslations("common");
  const tCurrency = useTranslations("common.ui.currency");
  const tHero = useTranslations("house.page.hero");
  const tPolicy = useTranslations("policy");
  const price = useViewerPrice(stay);
  const viewer = usePreferredCurrency();
  const own = guestPrice(stay);
  const [open, setOpen] = useState(false);
  const original = viewer !== stay.currency && own ? `${stay.currency} ${plainAmount(own.amount, stay.currency)}` : currencyLabel(viewer);
  return (
    <div className={cn(CARD, "flex flex-col gap-4")}>
      <div>
        <p className="flex items-baseline gap-1.5">
          <span className="text-h1 tabular-nums text-ink">{price.amount ?? price.label}</span>
          {price.amount && <span className="text-body text-muted">{tCommon("pp")}</span>}
          {price.estimated && <span className="text-body text-muted">{tCommon("estimated")}</span>}
        </p>
        {price.cap && <p className="mt-1 text-small text-muted">{t("neverMore", { price: price.cap })}</p>}
        <p className="mt-1 text-small text-muted">
          {original} ·{" "}
          <button type="button" onClick={() => setOpen(true)} className="font-semibold text-ink underline-offset-4 hover:underline">
            {tCurrency("change")}
          </button>
        </p>
      </div>
      {notice && <p className="text-small text-muted">{notice}</p>}
      <div className="flex flex-col gap-2 *:w-full">{cta}</div>
      {secondary && <div className="flex flex-col gap-2 empty:hidden *:w-full">{secondary}</div>}
      {note && <p className="text-small text-muted">{note}</p>}
      {showSteps && (
        <p className="text-small text-muted">
          {tHero("wayIn")} ·{" "}
          <Link href="/help#cancellation" className="underline-offset-4 hover:text-ink hover:underline">
            {tPolicy("link")}
          </Link>
        </p>
      )}
      <CurrencySheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

/** A Hosted House: what the host offers, as a card (the House model – lib/houseModel.ts offerOf). Nothing for a Crew House. */
export function HostOffersCard({ stay }: { stay: Stay }) {
  const tModel = useTranslations("house.model");
  const f = useFormat();
  const offer = offerOf(stay);
  if (!offer) return null;
  return (
    <section aria-label={tModel("hostOffersTitle")} data-host-offers className={cn(CARD, "flex flex-col gap-1.5")}>
      <p className="text-small text-muted">{tModel("hostOffersTitle")}</p>
      <p className="text-h3 text-ink">
        {offer.emoji && <span aria-hidden>{offer.emoji} </span>}
        {offer.text}
      </p>
      {offer.details && <p className="text-body text-ink">{offer.details}</p>}
      <p className="text-small text-muted">
        {stay.hostFeePerPerson ? `${tModel("offerPrice", { amount: f.price(stay.hostFeePerPerson, stay.currency) })} · ` : ""}
        {offer.included ? tModel("included") : tModel("extra")}
      </p>
    </section>
  );
}
