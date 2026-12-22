"use client";

// The public House page from 1100px in the card style (CLAUDE.md "Öffentliche House-Seite im Karten-Stil"): a 4-column grid between
// --page-gutter – columns 1–3 the content, column 4 the sticky join card. On top the photo card (the Explore card with the host in its notch,
// the gallery with "1 / 3" and the heart) and the head beside it; then three cards Host · Crew · The place; then the text in two columns
// (1–2 / 3). The dark strip over the full width is gone – price and actions live in the join card. Phones and tablets keep HouseHero.
import { placeStatusOf } from "@/lib/placeStatus";
import { ArrowUpRight, Check, Languages, MapPin, Share, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useTranslations } from "next-intl";
import { useFormatMoney } from "@/lib/formatMoney";
import { BackText } from "@/components/ui/BackButton";
import { useState, type ReactNode } from "react";
import { HouseCard, AreaPhotoLabel } from "@/components/HouseCard";
import { Img } from "@/components/ui/Img";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { buttonStyles } from "@/components/ui/ActionButton";
import { useLinkPreview } from "@/lib/useLinkPreview";
import { HouseActionBar } from "./HouseActionBar";
import { simpuloPlaceOfStay } from "@/lib/simpuloPlaces";
import { PlacePhoto } from "@/components/places/PlacePhoto";
import { PHOTO_BADGE } from "@/components/HouseCard";
import type { RequestPanelSend } from "./RequestPanel";
import { placeImageOf } from "@/config/place-images";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { listingDomain } from "@/lib/housePhotos";
import { useCrewFaceOf } from "@/components/ui/useCrewFaces";
import { useFormat } from "@/i18n/format";
import { houseTypeOf, includedOfferOf, lifestyleOf, livingOf, optionalExtrasOf } from "@/lib/houseModel";
import { librarySuggestions, useImageLibrary } from "@/lib/imageLibrary";
import { crewInOf, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { cn, firstName, openSpots, stayNights } from "@/lib/utils";

/**
 * The standard card height (CLAUDE.md "House-Seite Desktop in 4 Bereichen"): a House card of Explore and Your houses – one column of the
 * 4-column page grid, 4:5 –, so --card-h-standard = (container width − 3 gaps) ÷ 4 × 5/4, measured in the row's container (cqw).
 * Regel: Eine Reihe hat immer eine Höhe.
 */
const CARD_H_STANDARD = "calc((100cqw - 3 * var(--card-gap)) / 4 * 1.25)";

interface HouseDesktopProps {
  /** ?archive=1: a past House from a profile – no booking bar, no request, the crew as "{n} lived here" */
  archive?: boolean;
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
  /** The header's booking capsule (CLAUDE.md "Buchen in der Kopfleisten-Mitte"): the plain request opens the panel */
  onOpenRequest?: (open: () => void) => void;
  onSendRequest?: RequestPanelSend;
  /** "You're in Founder Lisbon on these dates" – small, with a warning symbol, inside the dark card */
  conflict?: ReactNode;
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
export function HouseDesktop({ archive = false, stay, host, crew, cta, note, onOpenRequest, onSendRequest, notice, conflict, left, right, after, onShare, barMenu }: HouseDesktopProps) {
  const tShare = useTranslations("invite");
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
  return (
    <div data-house-desktop className="page-grid hidden pt-3 split:block">
      <BackText fallback="/houses" className="mb-2" />
      <div className="@container">
        <div data-house-top className="grid grid-cols-4 gap-(--card-gap)" style={{ ["--card-h-standard" as string]: CARD_H_STANDARD, height: "var(--card-h-standard)" }}>
          <HouseCard stay={stay} host={host} crew={crew} gallery eager photos={photos} tabLinked />
          {/* CLAUDE.md "House-Seite Kopf neu": ONE dark card (the profile capsule's graphite) over columns 2–4, the House card's height, the
              card radius. Left the infos (light words), a fine line (white 10 %), right (~35 %) the place: fixed – its photo with "View
              listing ↗"; picked together – the area's map with "Place picked together" / "{Host} shortlists, crew votes". */}
          <div data-house-head className="ground-dark col-span-3 flex min-h-0 min-w-0 overflow-hidden rounded-(--card-radius) text-ink">
            <div className="relative flex min-w-0 flex-1 flex-col p-6">
              {(onShare || barMenu) && (
                <div data-house-head-actions className="absolute right-4 top-4 flex items-center gap-2">
                  {onShare && (
                    <button type="button" onClick={onShare} aria-label={tShare("share")} className={BAR_ROUND}>
                      <Share aria-hidden />
                    </button>
                  )}
                  {barMenu}
                </div>
              )}
              <p className="min-w-0 truncate pr-20 text-nav font-semibold text-muted">
                {stay.customVibe?.trim() || format.vibe(stay.vibe)} · {tModel(`lifestyles.${lifestyleOf(stay)}.name`)}
              </p>
              <h1 id="house-title-desk" className="mt-2 line-clamp-2 pb-[0.1em] pr-16 text-h1 text-ink [text-wrap:balance]">
                {stay.title}
              </h1>
              <p className="mt-2 text-body-lg text-muted">
                {stay.datesOpen ? `${format.stayDatesLong(stay)} · ${place}` : `${format.stayDatesLong(stay)} · ${format.nights(stayNights(stay))} · ${place}`}
              </p>
              {/* One chip row: type, duration, room, category, language – no #tags. */}
              <ul className="mt-4 flex flex-wrap gap-2 text-small font-medium text-ink">
                <li className="rounded-full bg-ink/10 px-3 py-1.5">{tModel(`type.${houseTypeOf(stay)}`)}</li>
                <li className="rounded-full bg-ink/10 px-3 py-1.5">{tModel(`duration.${living.duration}`)}</li>
                <li className="rounded-full bg-ink/10 px-3 py-1.5">{tModel(`room.${living.room}`)}</li>
                <li className="rounded-full bg-ink/10 px-3 py-1.5">{stay.customVibe?.trim() || format.vibe(stay.vibe)}</li>
                {languages.length > 0 && (
                  <li className="inline-flex items-center gap-1.5 rounded-full bg-ink/10 px-3 py-1.5">
                    <Languages aria-hidden className="size-3.5" />
                    {languages.join(", ")}
                  </li>
                )}
              </ul>
              {archive ? <LivedHere count={crew.length} /> : <CrewLine stay={stay} crew={crew} />}
              {conflict && (
                <p data-house-conflict className="mt-auto flex items-center gap-2 pt-4 text-small text-muted">
                  <TriangleAlert aria-hidden className="size-4 shrink-0 text-(--warn-text)" />
                  {conflict}
                </p>
              )}
            </div>
            <div className="relative w-[35%] shrink-0 border-l border-line">
              <PlaceSide stay={stay} host={host} />
            </div>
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
      {!archive && <HouseActionBar stay={stay} cta={cta} onOpenRequest={onOpenRequest} onSendRequest={onSendRequest} />}
    </div>
  );
}

/** The round buttons in the dark card's top right (Share, "···"): 32px, light and see-through on the dark ground. */
export const BAR_ROUND = "inline-flex size-8 items-center justify-center rounded-full bg-ink/10 text-ink transition-colors duration-150 hover:bg-ink/18 [&_svg]:size-4";

/** The area photo of the House's place: the library's for the most precise name (area, city), else the city's curated photo. */
function areaPhotoOf(stay: Stay, library: ReturnType<typeof useImageLibrary>): { src: string } | undefined {
  const names = [stay.location.area, stay.city, stay.location.city].filter((n): n is string => Boolean(n));
  const fromLibrary = names.map((city) => librarySuggestions(library, { city, region: stay.region }, lifestyleOf(stay))[0]).find(Boolean);
  if (fromLibrary) return fromLibrary;
  const curated = names.map((n) => placeImageOf(n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-"))).find(Boolean);
  return curated ? { src: curated } : undefined;
}

/** The archive (?archive=1): no faces – "{n} lived here". */
export function LivedHere({ count, className }: { count: number; className?: string }) {
  const t = useTranslations("house.page.desk");
  return <p data-lived-here className={className ?? "mt-5 text-body text-ink"}>{t("livedHere", { count })}</p>;
}

/**
 * The crew in the dark card (CLAUDE.md "House-Seite Kopf neu"): faces 40px side by side, 8px apart, no overlap, no dots; each open place a
 * dashed circle; beside them "{n} spots left of {m}". Someone the viewer may not see is a quiet filled circle.
 */
function CrewLine({ stay, crew }: { stay: Stay; crew: User[] }) {
  const t = useTranslations("house.page.desk");
  const tTiles = useTranslations("house.page.tiles");
  const store = useStore();
  const faceOf = useCrewFaceOf(stay);
  const left = Math.max(0, Math.min(openSpots(stay), stay.spotsTotal - crewInOf(store, stay)));
  const people = crew.slice(0, 8);
  const empty = Math.min(left, Math.max(0, 8 - people.length));
  return (
    <div data-crew-line className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <ul className="flex items-center gap-2">
        {people.map((member) => (
          <li key={member.id}>
            {faceOf(member) === "hidden" ? <span aria-hidden className="block size-10 rounded-full bg-ink/14" /> : <PersonPhoto src={member.photos[0]} alt={firstName(member)} size={40} className="size-10" />}
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <li key={`open-${i}`} aria-hidden className="size-10 rounded-full border border-dashed border-ink/35" />
        ))}
      </ul>
      <span className="text-body text-ink">{left > 0 ? t("spotsLeftOf", { count: left, total: stay.spotsTotal }) : tTiles("full")}</span>
    </div>
  );
}

/**
 * The place in the dark card's right part: fixed (a listing link) – its photo fills the part, at its foot "View listing ↗" (the host's link);
 * picked together – the area's map (/api/static-map, a mock picture in dev and demo) with "Place picked together" and "{Host} shortlists,
 * crew votes".
 */
function PlaceSide({ stay, host }: { stay: Stay; host?: User }) {
  const t = useTranslations("house.page.desk");
  // The place's honest status on the photo (CLAUDE.md "Open-a-House-Flow neu") – never "booked" before the host confirmed it.
  const tStatus = useTranslations("create.newFlow.placeStatus");
  const statusBadge = <span className={cn(PHOTO_BADGE, "absolute left-4 top-4")}>{tStatus(placeStatusOf(stay))}</span>;
  const library = useImageLibrary();
  const url = stay.listing?.url ?? stay.accommodationLink;
  const area = areaPhotoOf(stay, library);
  const fetched = useLinkPreview(stay.linkPreview?.imageUrl || !url ? null : url, stay.listing?.title);
  // A House on a Simpulo Place (picked in Open a House, or a window of a listed place) – CLAUDE.md "Places für Nutzer".
  const simpulo = simpuloPlaceOfStay(useStore().places, stay);
  // A Simpulo place (CLAUDE.md "Open a House – Place aus Simpulo Places"): its photo and "Simpulo place ✓" → its page – no outside platform.
  if (simpulo) {
    return (
      <div data-place-side="simpulo" className="absolute inset-0">
        <PlacePhoto src={simpulo.photos[0]} sizes="(min-width: 1100px) 26vw, 100vw" />
        {statusBadge}
        <span aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_45%,rgba(12,10,9,0.65)_100%)]" />
        <Link href={`/places/${simpulo.id}`} className={cn(PHOTO_BADGE, "absolute bottom-4 left-4 gap-1 hover:bg-ink/70")}>
          {t("simpuloPlace")}
          <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
        </Link>
      </div>
    );
  }
  if (url) {
    const preview = stay.linkPreview?.imageUrl ? stay.linkPreview.imageUrl : fetched?.imageUrl;
    const image = (USES_MOCK_DATA ? area?.src || preview : preview || area?.src) || "";
    return (
      <div data-place-side="fixed" className="absolute inset-0">
        {image ? <Img src={image} alt="" fill sizes="(min-width: 1100px) 26vw, 100vw" className="object-cover" /> : <MapPin aria-hidden className="absolute inset-0 m-auto size-6 text-muted" />}
        {statusBadge}
        {/* A photo's gradient (CLAUDE.md "Farbsystem": photo gradients are the exception) so the link stays readable. */}
        <span aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_45%,rgba(12,10,9,0.65)_100%)]" />
        <a href={url} target="_blank" rel="noopener noreferrer" className="absolute bottom-4 left-4 inline-flex items-center gap-1 rounded-full bg-shade/55 px-3.5 py-2 text-small font-semibold text-on-image backdrop-blur-md transition-colors hover:bg-shade/70">
          {t("viewListing")}
          <ArrowUpRight aria-hidden className="size-3.5" />
        </a>
      </div>
    );
  }
  const where = stay.location.area ? `${stay.location.area}, ${stay.location.city || stay.city}` : stay.location.city || stay.city || stay.region;
  const map = new URLSearchParams({ q: where, zoom: "12" });
  return (
    <div data-place-side="together" className="absolute inset-0 flex flex-col">
      <span className="relative min-h-0 flex-1 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- our own cached map route (a mock picture in dev and demo) */}
        <img src={`/api/static-map?${map}`} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      </span>
      <div className="shrink-0 p-4">
        <p className="text-body font-semibold text-ink">{tStatus("crew_decides")}</p>
        <p className="mt-0.5 text-small text-muted">{t("shortlists", { host: host ? firstName(host) : "" })}</p>
      </div>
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


/**
 * What the host offers (CLAUDE.md "House-Detailseite neu"): no paid services through Simpulo. Shared costs (laundry, scooters …) with their
 * price per person, split at cost; courses and coaching only as the host's own outside link, without a price. Nothing for a Crew House.
 */
export function HostOffersCard({ stay, nested = false }: { stay: Stay; nested?: boolean }) {
  const tModel = useTranslations("house.model");
  const fm = useFormatMoney();
  const offer = includedOfferOf(stay);
  const link = offer?.link && /^https?:\/\//.test(offer.link) ? offer.link : null;
  const shared = optionalExtrasOf(stay).filter((x) => x.id !== "offer" && x.price > 0);
  if (!link && shared.length === 0) return null;
  return (
    <section aria-label={tModel("hostOffersTitle")} data-host-offers className="flex flex-col gap-3">
      <h2 className={nested ? "text-body font-semibold text-ink" : "text-subhead text-ink"}>{tModel("hostOffersTitle")}</h2>
      {shared.map((x) => (
        <div key={x.id} data-offer-kind="shared" className="flex flex-col gap-1">
          <p className="text-body-lg text-ink">
            {x.emoji && <span aria-hidden>{x.emoji} </span>}
            {x.text}
          </p>
          {x.details && <p className="text-body text-ink">{x.details}</p>}
          <p className="text-small text-muted">{tModel("sharedCost", { amount: fm.money(x.price, stay.currency) })}</p>
        </div>
      ))}
      {offer && link && (
        <div data-offer-kind="external" className="flex flex-col gap-1">
          <a href={link} target="_blank" rel="noopener noreferrer" className="w-fit text-body-lg text-ink underline-offset-4 hover:underline">
            {offer.emoji && <span aria-hidden>{offer.emoji} </span>}
            {offer.text} ↗
          </a>
          <p className="text-small text-muted">{tModel("externalOffer")}</p>
        </div>
      )}
    </section>
  );
}
