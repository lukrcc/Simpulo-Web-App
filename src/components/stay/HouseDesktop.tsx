"use client";

// The public House page from 1100px in the card style (CLAUDE.md "Öffentliche House-Seite im Karten-Stil"): a 4-column grid between
// --page-gutter – columns 1–3 the content, column 4 the sticky join card. On top the photo card (the Explore card with the host in its notch,
// the gallery with "1 / 3" and the heart) and the head beside it; then three cards Host · Crew · The place; then the text in two columns
// (1–2 / 3). The dark strip over the full width is gone – price and actions live in the join card. Phones and tablets keep HouseHero.
import { ArrowRight, ArrowUpRight, Heart, Languages, MapPin, Share } from "lucide-react";
import { createPortal } from "react-dom";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { usePreviewGuard } from "@/components/PreviewMode";
import { usePageSlot } from "@/lib/headerSlot";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { CrewRow } from "@/components/CrewRow";
import { HouseCard, AreaPhotoLabel } from "@/components/HouseCard";
import { Img } from "@/components/ui/Img";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { buttonStyles } from "@/components/ui/ActionButton";
import { useLinkPreview } from "@/lib/useLinkPreview";
import { HouseActionBar } from "./HouseActionBar";
import { placeImageOf } from "@/config/place-images";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { listingDomain } from "@/lib/housePhotos";
import { useCrewFaceOf } from "@/components/ui/useCrewFaces";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { isVerified } from "@/lib/verification";
import { useFormat } from "@/i18n/format";
import { houseTypeOf, includedOfferOf, lifestyleOf, livingOf, optionalExtrasOf, tagsOf } from "@/lib/houseModel";
import { librarySuggestions, useImageLibrary } from "@/lib/imageLibrary";
import { crewInOf, getCurrentUser, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { cn, firstName, openSpots, stayNights } from "@/lib/utils";

/** The card building block: white (dark: the raised surface), the card radius, no line, no shadow. */
const CARD = "rounded-(--card-radius) bg-(--surface) p-6";

/**
 * The standard card height (CLAUDE.md "House-Seite Desktop in 4 Bereichen"): a House card of Explore and Your houses – one column of the
 * 4-column page grid, 4:5 –, so --card-h-standard = (container width − 3 gaps) ÷ 4 × 5/4, measured in the row's container (cqw).
 * Regel: Eine Reihe hat immer eine Höhe.
 */
const CARD_H_STANDARD = "calc((100cqw - 3 * var(--card-gap)) / 4 * 1.25)";

interface HouseDesktopProps {
  stay: Stay;
  host?: User;
  crew: User[];
  /** The main action ("Request to join", orange) */
  cta: ReactNode;
  /** "Request with friends" */
  secondary: ReactNode;
  /** Kept for callers – Share and "···" live in the header bar now */
  actions?: ReactNode;
  /** The header bar's middle (from 1100px): Share · ♡ Save · "···" (Show QR code, Report) */
  onShare?: () => void;
  barMenu?: ReactNode;
  /** Lines under the actions (the waitlist, a reserved spot, the women-only notice …) */
  note?: ReactNode;
  notice?: ReactNode;
  /** "Free to request · Pay only after the host says yes · Cancellation rules" */
  showSteps: boolean;
  onRequestWithFriend?: () => void;
  /** The text in two columns under the top row (columns 1–3): left and right */
  left: ReactNode;
  right: ReactNode;
  /** Under the text, columns 1–3 (the rooms, past crews, this place) */
  after?: ReactNode;
}

/**
 * The public House page from 1100px (CLAUDE.md "House-Seite Desktop in 4 Bereichen"): the top row in the 4-column grid at the standard
 * card height – the House card (1), the info card (2–3: the head, the crew line, the first sentence of "Why I'm hosting"), the booking card
 * and The place under it (4). Under it the text on the page's tone (1–3) and, once the booking card has left the window, a compact booking
 * card sticky in column 4. The dark band "More houses like this" closes the page (StayDetail).
 */
export function HouseDesktop({ stay, host, crew, cta, secondary, note, notice, onRequestWithFriend, left, right, after, onShare, barMenu }: HouseDesktopProps) {
  const tModel = useTranslations("house.model");
  const format = useFormat();
  const library = useImageLibrary();
  const living = livingOf(stay);
  const city = stay.location.city || stay.city || stay.region.split(",")[0];
  const place = stay.location.area ? `${stay.location.area}, ${city}` : city;
  const languages = [...new Set([stay.language, ...(stay.languages ?? [])].filter(Boolean).map(format.language))].slice(0, 3);
  // The House card's photos: the House's own (the place, a Hosted House's activity), else the area photo – never the host's portrait.
  const area = areaPhotoOf(stay, library);
  const photos = stay.photos?.length ? stay.photos : area ? [area.src] : [];
  const why = firstSentence(stay.whyText);
  return (
    <div data-house-desktop className="page-grid hidden pt-(--section-gap) split:block">
      <HouseBarActions stay={stay} onShare={onShare} menu={barMenu} />
      <div className="@container">
        <div data-house-top className="grid grid-cols-4 gap-(--card-gap)" style={{ ["--card-h-standard" as string]: CARD_H_STANDARD, height: "var(--card-h-standard)" }}>
          <HouseCard stay={stay} host={host} crew={crew} gallery eager photos={photos} tabLinked />
          <div data-house-head className={cn(CARD, "col-span-2 flex min-h-0 min-w-0 flex-col overflow-hidden")}>
            <p className="min-w-0 truncate text-eyebrow uppercase text-muted">
              {stay.customVibe?.trim() || format.vibe(stay.vibe)} · {tModel(`lifestyles.${lifestyleOf(stay)}.name`)}
            </p>
            <h1 id="house-title-desk" className="mt-2 line-clamp-2 pb-[0.1em] text-h1 text-ink [text-wrap:balance]">
              {stay.title}
            </h1>
            <p className="mt-2 text-body-lg text-muted">
              {stay.datesOpen ? `${format.stayDatesLong(stay)} · ${place}` : `${format.stayDatesLong(stay)} · ${format.nights(stayNights(stay))} · ${place}`}
            </p>
            <ul className="mt-4 flex flex-wrap gap-2 text-small font-medium text-ink">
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
            <CrewLine stay={stay} crew={crew} onRequestWithFriend={onRequestWithFriend} />
            {why && <p className="mt-auto line-clamp-2 pt-4 text-body-lg text-ink">“{why}”</p>}
          </div>
          {/* Column 4: The place over the full row height (the booking lives in the glass bar over the tab bar – HouseActionBar). */}
          <div className="flex min-h-0 min-w-0 flex-col">
            <PlaceCard stay={stay} host={host} />
          </div>
        </div>
      </div>

      {/* Under the top row: the text (columns 1–3, on the page's tone, no boxes). Notices that used to stand in the booking card. */}
      <div className="mt-(--section-gap) grid grid-cols-4 gap-x-(--card-gap)">
        <div className="col-span-3 grid min-w-0 grid-cols-2 gap-x-12">
          {(notice || note) && (
            <div data-house-notes className="col-span-2 mb-8 flex flex-col gap-1 text-body text-muted empty:hidden">
              {notice && <p>{notice}</p>}
              {note && <p>{note}</p>}
            </div>
          )}
          <div className="flex min-w-0 flex-col gap-12">{left}</div>
          <div className="flex min-w-0 flex-col gap-12">{right}</div>
          {after && <div className="col-span-2">{after}</div>}
        </div>
      </div>
      <HouseActionBar stay={stay} cta={cta} secondary={secondary} />
    </div>
  );
}

/** The header bar's capsules (CLAUDE.md "House-Seite Desktop in 4 Bereichen"): Share · ♡ Save · "···" – in the bar's middle (page slot). */
export const BAR_ROUND = "inline-flex size-8 items-center justify-center rounded-full bg-(--glass-float-solid) text-(--hdr-item-on) transition-opacity duration-150 hover:opacity-80 [&_svg]:size-4";
const BAR_PILL = "inline-flex h-8 items-center gap-1.5 rounded-full bg-(--glass-float-solid) px-3.5 text-nav font-medium text-(--hdr-item-on) transition-opacity duration-150 hover:opacity-80 [&_svg]:size-4";

function HouseBarActions({ stay, onShare, menu }: { stay: Stay; onShare?: () => void; menu?: ReactNode }) {
  const slot = usePageSlot();
  const tShare = useTranslations("invite");
  const tSave = useTranslations("common.ui.save");
  const store = useStore();
  const requireAuth = useRequireAuth();
  const guard = usePreviewGuard();
  const saved = getCurrentUser(store)?.savedStayIds?.includes(stay.id) ?? false;
  if (!slot) return null;
  return createPortal(
    <div data-house-bar className="flex items-center justify-center gap-2">
      {onShare && (
        <button type="button" onClick={onShare} className={BAR_PILL}>
          <Share aria-hidden />
          {tShare("share")}
        </button>
      )}
      <button type="button" aria-pressed={saved} onClick={() => guard(() => requireAuth(() => store.toggleSaved(stay.id), { reason: "save" }))} className={BAR_PILL}>
        <Heart aria-hidden className={cn(saved && "fill-accent text-accent")} />
        {saved ? tSave("saved") : tSave("saveShort")}
      </button>
      {menu}
    </div>,
    slot,
  );
}

/** The first sentence of a text (at most 150 characters), for the quote in the info card. */
function firstSentence(text?: string): string | null {
  const first = text?.trim().split(/(?<=[.!?])\s+/)[0]?.trim();
  if (!first) return null;
  return first.length > 150 ? `${first.slice(0, 147).trimEnd()}…` : first;
}

/** The area photo of the House's place: the library's for the most precise name (area, city), else the city's curated photo. */
function areaPhotoOf(stay: Stay, library: ReturnType<typeof useImageLibrary>): { src: string } | undefined {
  const names = [stay.location.area, stay.city, stay.location.city].filter((n): n is string => Boolean(n));
  const fromLibrary = names.map((city) => librarySuggestions(library, { city, region: stay.region }, lifestyleOf(stay))[0]).find(Boolean);
  if (fromLibrary) return fromLibrary;
  const curated = names.map((n) => placeImageOf(n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-"))).find(Boolean);
  return curated ? { src: curated } : undefined;
}

/** The crew in the info card: faces and open places, "{n} spots left of {y}", "{x} in the crew verified", "Bring a friend →". */
function CrewLine({ stay, crew, onRequestWithFriend }: { stay: Stay; crew: User[]; onRequestWithFriend?: () => void }) {
  const t = useTranslations("house.page.desk");
  const tTiles = useTranslations("house.page.tiles");
  const store = useStore();
  const faceOf = useCrewFaceOf(stay);
  const shown = crew.filter((member) => faceOf(member) !== "hidden");
  const left = Math.max(0, Math.min(openSpots(stay), stay.spotsTotal - crewInOf(store, stay)));
  const verified = shown.filter(isVerified).length;
  return (
    <div data-crew-line className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <CrewRow stay={stay} crew={shown} size="sm" max={6} hiddenCount={crew.length - shown.length} className="min-w-0 flex-nowrap" />
      <span className="text-body text-ink">{left > 0 ? t("spotsLeftOf", { count: left, total: stay.spotsTotal }) : tTiles("full")}</span>
      {verified > 0 && (
        <span className="inline-flex items-center gap-1 text-small text-muted">
          <VerifiedBadge size={14} />
          {t("crewVerified", { count: verified })}
        </span>
      )}
      {onRequestWithFriend && left >= 2 && (
        <button type="button" onClick={onRequestWithFriend} data-preview-action className="group inline-flex items-center gap-1 text-body font-semibold text-ink underline-offset-4 hover:underline">
          {tTiles("bringFriend")}
          <ArrowRight aria-hidden className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
        </button>
      )}
    </div>
  );
}


/**
 * The place (column 4 under the booking card – it fills the rest of the row): the picture edge to edge. With a link the listing's picture
 * and a capsule "{domain} ↗"; a click opens the large preview (a window on dark: the picture, the listing's title, "Open on {domain} ↗"). The
 * mock (dev, demo): every link the area photo of its place (its listing URLs have no picture of their own). Without a link the area photo
 * (labelled "Area photo") and "We'll pick the place together with {Host}".
 */
export function PlaceCard({ stay, host }: { stay: Stay; host?: User }) {
  const t = useTranslations("house.page.desk");
  const library = useImageLibrary();
  const [open, setOpen] = useState(false);
  const url = stay.listing?.url ?? stay.accommodationLink;
  const area = areaPhotoOf(stay, library);
  const fetched = useLinkPreview(stay.linkPreview?.imageUrl ? null : url, stay.listing?.title);
  const frame = "relative min-h-0 flex-1 overflow-hidden rounded-(--card-radius) bg-(--surface)";
  if (!url)
    return (
      <section aria-labelledby="place-desk" data-place-card className={frame}>
        {area ? <Img src={area.src} alt="" fill sizes="(min-width: 1100px) 25vw, 100vw" className="object-cover" /> : <MapPin aria-hidden className="absolute inset-0 m-auto size-6 text-muted" />}
        {/* A photo's gradient (CLAUDE.md "Farbsystem": photo gradients are the exception) so the words stay readable. */}
        <span aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_30%,rgba(12,10,9,0.7)_100%)]" />
        <h2 id="place-desk" className="absolute inset-x-4 bottom-4 flex flex-col items-start gap-1.5 text-body font-semibold text-on-image">
          {area && <AreaPhotoLabel />}
          {t("togetherWith", { host: host ? firstName(host) : "" })}
        </h2>
      </section>
    );
  const preview = stay.linkPreview?.imageUrl ? { title: stay.linkPreview.title, imageUrl: stay.linkPreview.imageUrl, domain: stay.linkPreview.domain } : fetched;
  const domain = preview?.domain || listingDomain(url);
  const title = preview?.title || stay.listing?.title || domain;
  const image = (USES_MOCK_DATA ? area?.src || preview?.imageUrl : preview?.imageUrl || area?.src) || "";
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t("placeOpen", { domain })} data-place-card className={cn(frame, "text-left transition-transform duration-150 ease-out hover:scale-[0.98] motion-reduce:hover:scale-100")}>
        {image ? <Img src={image} alt="" fill sizes="(min-width: 1100px) 25vw, 100vw" className="object-cover" /> : <MapPin aria-hidden className="absolute inset-0 m-auto size-6 text-muted" />}
        <span className="absolute bottom-4 left-4 inline-flex max-w-[calc(100%-32px)] items-center gap-1 rounded-full bg-shade/55 px-3 py-1.5 text-small font-semibold text-on-image backdrop-blur-md">
          <span className="truncate">{domain}</span>
          <ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
        </span>
      </button>
      <ModalOverlay open={open} onClose={() => setOpen(false)} labelledBy="place-preview-title" panelClassName="w-[min(960px,calc(100vw-48px))] overflow-hidden rounded-3xl bg-stage text-on-image">
        <div data-place-preview className="flex flex-col">
          <span className="relative block aspect-16/9 bg-shade">{image && <Img src={image} alt="" fill sizes="960px" className="object-cover" />}</span>
          <div className="flex flex-wrap items-center justify-between gap-4 p-6">
            <span className="min-w-0">
              <span id="place-preview-title" className="block truncate text-h3">{title}</span>
              <span className="block text-small text-on-image/70">{domain}</span>
            </span>
            <span className="flex items-center gap-2">
              <button type="button" onClick={() => setOpen(false)} className="h-11 rounded-full px-5 text-body font-semibold text-on-image hover:bg-on-image/10">
                {t("placeClose")}
              </button>
              <a href={url} target="_blank" rel="noopener noreferrer" className={buttonStyles("brand", "md")}>
                {t("placeOnSite", { domain })} ↗
              </a>
            </span>
          </div>
        </div>
      </ModalOverlay>
    </>
  );
}


/** A Hosted House: what the host offers, as a card (the House model – lib/houseModel.ts offerOf). Nothing for a Crew House. */
export function HostOffersCard({ stay }: { stay: Stay }) {
  const tModel = useTranslations("house.model");
  const f = useFormat();
  const included = includedOfferOf(stay);
  const extras = optionalExtrasOf(stay);
  if (!included && extras.length === 0) return null;
  return (
    // Simple lines on the page's tone (CLAUDE.md "House-Seite Desktop in 4 Bereichen") – no card. "Included" for everyone, each optional extra
    // "Optional · €x pp" – guests add those in the move-in sheet (CLAUDE.md "Move-in-Konfigurator").
    <section aria-label={tModel("hostOffersTitle")} data-host-offers className="flex flex-col gap-3">
      <h2 className="text-subhead text-ink">{tModel("hostOffersTitle")}</h2>
      {included && (
        <div className="flex flex-col gap-1">
          <p className="text-body-lg text-ink">
            {included.emoji && <span aria-hidden>{included.emoji} </span>}
            {included.text}
          </p>
          {included.details && <p className="text-body text-ink">{included.details}</p>}
          <p data-offer-kind className="text-small text-muted">
            {tModel("included")}
            {stay.hostFeePerPerson ? ` · ${tModel("offerPrice", { amount: f.price(stay.hostFeePerPerson, stay.currency) })}` : ""}
          </p>
        </div>
      )}
      {extras.map((x) => (
        <div key={x.id} className="flex flex-col gap-1">
          <p className="text-body-lg text-ink">
            {x.emoji && <span aria-hidden>{x.emoji} </span>}
            {x.text}
          </p>
          {x.details && <p className="text-body text-ink">{x.details}</p>}
          <p data-offer-kind className="text-small text-muted">
            {tModel("extra", { amount: f.price(x.price, stay.currency) })}
          </p>
        </div>
      ))}
    </section>
  );
}
