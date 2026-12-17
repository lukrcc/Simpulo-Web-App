"use client";
import { useTaxonName } from "@/components/creator/TaxonomySteps";
import { taxaOf } from "@/lib/data/taxonomy";
import { useIntoName } from "@/components/profile/IntoSkills";
import { crewInterests } from "@/lib/crewProfile";
import { FormatIcons } from "@/components/creator/CreatorSteps";

import { startHref } from "@/lib/startSuggested";
import { IdeaTabContent } from "@/components/ui/SuggestedTab";
import { useRoomHint } from "@/lib/houses/useRooms";
import { hostLivesHere } from "@/lib/ownPlaces";
import { DEPTH_CAPSULE, depthOf } from "@/config/depth";
import { usePeopleSignal, useYourPeople } from "@/lib/useYourPeople";
import { useTodayIso } from "@/lib/birthDate";
import { canPay, useDepthChoice, usePlatformPhase } from "@/config/platform";
import { Camera, ChevronLeft, ChevronRight, MessageCircle, UserRound, Info } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { CardTab } from "@/components/ui/CardTab";
import { useCrewFaceOf } from "@/components/ui/useCrewFaces";
import { cardTitle, houseCardTextShadow } from "@/components/ui/glass";
import { photoMetaOf } from "@/lib/data";
import { IconButton } from "@/components/ui/IconButton";
import { Img } from "@/components/ui/Img";
import { useNotchClip } from "@/components/ui/notch";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { CardPrice } from "@/components/ui/PriceLine";
import { SHOW_MOCK_INTEREST } from "@/config/explore";
import { SaveButton } from "@/components/ui/SaveButton";
import { useFormat } from "@/i18n/format";
import { rememberOrigin } from "@/lib/houseTransition";
import { crewInOf, getCurrentUser, isInvitedTo, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { usePhotoDrag } from "@/lib/usePhotoDrag";
import { useSnapCarousel } from "@/lib/useSnapCarousel";
import { placeShortOf } from "@/lib/shortName";
import { useFeatureFlag } from "@/lib/featureFlags";
import { lifestyleOf, livingOf, offerOf } from "@/lib/houseModel";
import { DURATION_STEPS, nearestDurationStep } from "@/config/durations";
import { coverIsArea, coverListing } from "@/lib/housePhotos";
import { cn, firstName, housePhotos, openSpots } from "@/lib/utils";
import { MEDIA } from "@/config/breakpoints";

/**
 * The one House card of the app – Explore's card everywhere a House shows as a tile (Explore, shelves, Your houses, the profile,
 * similar Houses, Saved, city pages): the photo fills the card (4:5), a dark gradient at the bottom, on it the title (one line),
 * dates · place (one line) and a footer; the host's tab in the notch top left. Radius, shadow, hover and type are the same everywhere.
 *
 * The two variants:
 * - `notch`: "host" (default) – the host's avatar, name and Verified; "you" – your own House: "You" with your avatar; "none" – no tab (the
 *   House page's head, where the host has their own column).
 * - `footer`: "explore" (default) – price, host note, crew and the host's socials; "status" (Your houses) – the crew and the one live
 *   line (`live`) on the left, `status` on the right (a dark glass chip, or a light glass button when something needs doing – it opens
 *   its action, not the card). Status cards are calm: no heart, no photo arrows, no hover zoom; `menu` sits top right.
 *
 * Where a card is mounted rather than how it looks (the Spotlight uses the shelf card as it is – CLAUDE.md "Spotlight-Karten = Reihen-Karte"): `gallery` (the House
 * page: every photo, no text, nothing opens) and `preview` (Open a House's live preview: no links).
 */
interface HouseCardProps {
  /** "grid" (the default): the photos swipe, arrows on hover, dots. "shelf": the first photo only – a swipe moves the shelf's row. */
  variant?: "grid" | "shelf";
  /** Explore's one highlight per block: two columns wide, as high as the row (the photo landscape) */
  wide?: boolean;
  /** What the footer shows (default from `variant`): shelf – a footer only for a
   *  personal link ("Anna is in"), else the note (or "1 spot left"); grid – the compact crew. */
  context?: "shelf" | "grid";
  /** Why it's highlighted – a small capsule top left ("Last spot", "Starts in 5 days") */
  highlight?: string;
  stay: Stay;
  host?: User;
  /** Host first, then accepted guests */
  crew?: User[];
  notch?: "host" | "you" | "none";
  /** "memory": a past House in Your houses – no price or spots: who you lived with (avatars + `live`: "Lived with · Nov 2026") left, `status` (its action, "Do it again") right */
  footer?: "explore" | "status" | "memory" | "archive";
  /** footer="status": the right side – <CardStatusChip> or <CardStatusAction>; footer="explore": an action instead of the socials ("Join them") */
  /** An orange dot before the `live` line: unread news */
  liveDot?: boolean;
  status?: ReactNode;
  /** footer="status": the one live line beside the crew ("Pay within 30h", "2 spots left", "Starts in 12 days") – else "N of M" */
  live?: string;
  /** footer="status": top right where the heart would be, e.g. a draft's "…" menu */
  menu?: ReactNode;
  /** Where the card goes instead of the House page (Your houses: the House's own page there) */
  href?: string;
  /** Instead of following the link: open this (an idea's panel – CLAUDE.md "Explore – Ideas for you") */
  onOpen?: () => void;
  /** Load its photo at once (the Spotlight's cards near the centre); everything else loads lazily as it nears the window */
  eager?: boolean;
  /** Mounted on the House page: 3:4, every photo by swipe or drag, no text, nothing opens */
  gallery?: boolean;
  /** The House page: its own photos (the place, or a Hosted House's activity – never the host's portrait) instead of housePhotos */
  photos?: string[];
  /** The host tab links to the host's profile (the House page) */
  tabLinked?: boolean;
  /** Mounted in Open a House's live preview: no links */
  preview?: boolean;
  /** The date part of the "Date · Place" line instead of the House's dates (Start a House's preview: "July · dates with crew") */
  dateLine?: string;
  /** A small dark-glass label over the title (Start a House's preview: the picked Simpulo Place's name, or "Place picked") */
  placeLabel?: ReactNode;
  /** The capsule on the photo instead of the lifestyle (Start a House's preview: the House vibe – Own thing · Balanced · Together) */
  badge?: string;
  /** No ♡ on the photo (the House page saves in its header – CLAUDE.md "House-Detail") */
  noSave?: boolean;
  /** preview: without photos, a neutral avatar placeholder with this text */
  photoPlaceholder?: string;
  className?: string;
}

export const CARD_SIZES = "(min-width: 1000px) 400px, (min-width: 700px) 50vw, 100vw";
export const MAX_PHOTOS = 5;
/**
 * Hover (desktop, and keyboard focus): only a very slight lift – scale 1.02 in 200ms, no shadow, no light, nothing under the card (globals.css
 * .card-hover). Reduced motion: nothing moves.
 */
/** The photo arrows: 16px from the card's edge, in the middle, while the pointer is over the card (or on keyboard focus). Touch swipes. */
export const PHOTO_ARROW = "photo-arrow absolute top-1/2 z-10 -translate-y-1/2 opacity-0 before:absolute before:-inset-1 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:hidden";

/** Where the darkening starts and reaches a1 (% of the card's height). The title starts at ~58–60 %: a1 has to be there already – with the
 *  first draft's 55 % / 78 % the brightest photos stayed under 2.5 : 1 (measured). */
const SHADE_FROM = 22;
const SHADE_MID = 42;
/** "#1a1614" → "26 22 20". */
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");
/** The card's darkening for one photo, in its own colour: a1 = .35 + lum × .25 at 78 %, a2 = .70 + lum × .20 at the foot. */
export function shadeOf(src: string): string {
  const { tint, lum } = photoMetaOf(src);
  const rgb = rgbOf(tint);
  return `linear-gradient(to bottom, transparent ${SHADE_FROM}%, rgb(${rgb} / ${(0.35 + lum * 0.25).toFixed(3)}) ${SHADE_MID}%, rgb(${rgb} / ${(0.7 + lum * 0.2).toFixed(3)}) 100%)`;
}

export function HouseCard({ stay, onOpen, host, crew = [], notch = "host", footer = "explore", status, live, liveDot = false, menu, href, eager = false, gallery = false, photos: photosProp, tabLinked = false, preview = false, badge, placeLabel, dateLine, noSave = false, photoPlaceholder, variant = "grid", wide = false, highlight, context: contextProp, className }: HouseCardProps) {
  const tCreator = useTranslations("creator");
  const tLightbox = useTranslations("house.lightbox");
  // Your own cards (footer="status", Your houses): calm – no heart, no photo arrows or dots, no hover zoom.
  const calm = footer !== "explore";
  const t = useTranslations("explore");
  const tHome = useTranslations("houses.home");
  const store = useStore();
  const me = getCurrentUser(store);
  const invited = isInvitedTo(store, stay.id);
  const format = useFormat();
  // Your people in this House (not in the Spotlight, which shows every card the same).
  const peopleHint = usePeopleSignal(stay);
  const signal = preview || stay.isExample ? null : peopleHint;
  const tCrew = useTranslations("common.ui.crewLine");
  const tMix = useTranslations("crewMix");
  const tIdeas = useTranslations("houseIdeas");
  const tModel = useTranslations("house.model");
  // "Host offers …" only behind the flag (CLAUDE.md "Interessen, Skills, Crew-Art": offerSomething off – no paid offers on cards).
  const offerOn = useFeatureFlag("offerSomething");
  const offer = offerOn ? offerOf(stay) : null;
  // The cover first, then the rest of the House's world (the host's portrait belongs in the tab). The Spotlight shows one photo.
  // In a shelf (variant "shelf") only the first photo: no photo arrows, no dots – a sideways swipe moves the row, never the photos.
  const single = variant === "shelf";
  const context = contextProp ?? (variant === "shelf" ? "shelf" : "grid");
  const today = useTodayIso();
  const tHighlight = useTranslations("explore.cards.highlight");
  const startsIn = today ? Math.round((Date.parse(`${stay.startDate.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000) : null;
  // Before the launch and in the beta nothing is paid, so nothing is urgent either (config/platform.ts): no "Last spot", "Starts in 5 days",
  // "1 spot left" or pay hints on cards.
  const phase = usePlatformPhase();
  const urgent = canPay(phase);
  // An example House (pre-launch, beta): "Example" top left, no faces, no urgency; a founding House (beta): "Founding House".
  const example = Boolean(stay.isExample);
  const tPlatform = useTranslations("platform");
  const tCover = useTranslations("coverPicker");
  // The social depth (config/depth.ts): "Easy House" / "Deep House" in the same slot, last in line – only while the choice is on, never in the
  // Spotlight; Balanced (the default) stays quiet.
  const depthOn = useDepthChoice();
  const depth = depthOf(stay, depthOn);
  const tDepth = useTranslations("depth.capsule");
  const depthCapsule = depthOn && DEPTH_CAPSULE.includes(depth) ? tDepth(depth) : undefined;
  // "Host from your place" (lib/ownPlaces.ts): "Host lives here" in the same slot, after the urgency and before the depth – never in the
  // Spotlight (like the depth capsule).
  const homeCapsule = hostLivesHere(stay) ? tPlatform("ownPlace.capsule") : undefined;
  // A real last spot (from the bookings, never an example): "Last spot" top left on every card, in the grid and the shelves too – the one
  // hint; the footer stays the usual "3 of 4 in" (CLAUDE.md "Explore – breite Karte nur für echten letzten Platz").
  // Since "Explore – Karussell, All Houses mit Einschüben" there is no own "Last spots" row: one or two free spots are a badge on the card.
  const free = openSpots(stay);
  const lastSpot = urgent && !example && free >= 1 && free <= 2;
  const lastSpotLabel = lastSpot ? (free === 1 ? tHighlight("lastSpot") : tHighlight("lastSpots", { count: free })) : undefined;
  // One mark per card: a Suggested House says so in its notch – no "Example" capsule on the photo.
  const capsule = example ? undefined : stay.isFounding ? tPlatform("founding.capsule") : ((urgent ? (highlight ?? lastSpotLabel) : undefined) ?? homeCapsule ?? depthCapsule);
  const capsuleDot = !example && !stay.isFounding && capsule !== depthCapsule && capsule !== homeCapsule;
  const capsuleCalm = capsule !== undefined && capsule === lastSpotLabel;
  const photos = photosProp?.length ? photosProp : host ? housePhotos(stay, host).slice(0, gallery ? undefined : single ? 1 : MAX_PHOTOS) : single ? housePhotos(stay).slice(0, 1) : housePhotos(stay).slice(0, MAX_PHOTOS);
  const { ref, active, onScroll, scrollTo, step } = useSnapCarousel<HTMLDivElement>(photos.length);
  const drag = usePhotoDrag(ref, active, scrollTo, gallery && photos.length > 1);
  // The House page's card: ← → page through the photos (not while typing or in a dialog).
  useEffect(() => {
    if (!gallery || photos.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable], [role=dialog], [aria-modal]") || document.querySelector("[aria-modal=true]")) return;
      step(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gallery, photos.length, step]);
  const [revealRef, revealed] = useRevealOnce<HTMLElement>();
  // One clipped layer: photos, gradient and overlays inside the notched silhouette; the tab sits beside it.
  const clipRef = useRef<HTMLDivElement>(null);
  useNotchClip(revealRef, clipRef);

  // A Suggested House has no page of its own (CLAUDE.md "Suggested Houses haben keine eigene Seite"): the card is Start a House at its review.
  const target = href ?? (example ? startHref(stay) : `/house/${stay.slug}`);
  const formatter = useFormatter();
  // No start yet (a preview before the dates): no month to name.
  const monthYear = /^\d{4}-\d{2}/.test(stay.startDate) ? formatter.dateTime(new Date(`${stay.startDate.slice(0, 7)}-01T00:00:00Z`), { month: "long", year: "numeric", timeZone: "UTC" }) : "";
  // "you": the viewer; logged out (How it works shows how a host sees it) the person given as host stands in.
  // "none": no tab at all (the House page names its host beside the photo).
  const tabPerson = notch === "none" ? undefined : notch === "you" ? (me ?? host) : host;
  const arrowSize = gallery ? "md" : "sm";

  return (
    // The frame scales on hover as one element (clipped card + tab); the clip sits on the inner layer.
    <article
      ref={revealRef}
      data-notch="pending"
      data-house-card={stay.id}
      className={cn(
        "notch-frame group relative isolate",
        gallery ? "aspect-4/5" : calm ? "aspect-4/5" : wide ? "card-hover h-full" : "card-hover aspect-4/5",
        // Mobile only: fade/slide in once when scrolled into view.
        !revealed && "max-md:motion-safe:translate-y-3 max-md:motion-safe:opacity-0",
        className,
      )}
    >
      {/* The one rounded layer: 24px radius, overflow hidden (notched by clip-path), surface behind the photo; no border, ring or outline. */}
      {/* Depth: a wrapper with the shadow (filter: drop-shadow follows the notch; on the clipped layer itself the clip would cut it off) – only
          the Spotlight's cards have one (globals.css .card-depth). Same box as the card: no size or place changes. */}
      <div className="card-depth h-full w-full">
      <div ref={clipRef} data-notch-clip data-surface="dark" className={cn("relative h-full w-full overflow-hidden rounded-3xl bg-surface", (tabPerson || (example && notch !== "none")) && "rounded-tl-none")}>
        {/* Photo track – each slide is the card link, so swiping and tapping both work. The Spotlight has no scroller (its carousel swipes). */}
        <div ref={ref} onScroll={onScroll} {...drag.props} className={cn("flex h-full", single ? "overflow-hidden" : "no-scrollbar snap-x snap-mandatory overflow-x-auto", drag.className)}>
          {photos.length === 0 &&
            (photoPlaceholder ? (
              <div className="flex h-full w-full shrink-0 flex-col items-center justify-center gap-3 bg-line pb-24 text-muted">
                <span className="flex size-20 items-center justify-center rounded-full bg-surface/70">
                  <UserRound className="size-10 text-muted" strokeWidth={1.5} aria-hidden />
                </span>
                <span className="text-body font-medium">{photoPlaceholder}</span>
              </div>
            ) : (
              // No photo yet (a draft): a calm warm surface with a camera.
              <div className="flex h-full w-full shrink-0 items-start justify-center bg-linear-to-br from-(--card-blank-from) to-(--card-blank-to) pt-[30%] text-ink/30">
                <Camera className="size-10" strokeWidth={1.5} aria-hidden />
              </div>
            ))}
          {photos.map((src, i) => {
            // Photos only change by swipe, arrow or dot – never on hover.
            const image = (
              <Img
                src={src}
                alt={t("cards.photoAlt", { title: stay.title, number: i + 1 })}
                fill
                sizes={gallery ? `${MEDIA.desktop} 600px, 520px` : CARD_SIZES}
                loading={eager || (gallery && i === 0) ? "eager" : "lazy"}
                className="object-cover"
                style={i === 0 && stay.focalPoint ? { objectPosition: `${stay.focalPoint.x}% ${stay.focalPoint.y}%` } : undefined}
              />
            );
            // The darkening in the photo's own colour (lib/data photoMetaOf: its lower third's tint at 12 % lightness, and how bright it is):
            // transparent to 55 %, a1 = .35 + lum × .25 at 78 %, a2 = .70 + lum × .20 at the foot – bright photos darker. In each slide, so it
            // swipes with its photo.
            const shade = !gallery && <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: shadeOf(src) }} />;
            // The stepped blur of the lower ~40 %: the same photo four times, blurred 2 · 6 · 12 · 20px, each masked in from 60 · 70 · 80 · 90 %
            // over the next 10 % (globals.css .card-blur-img) – the upper 60 % stays sharp. Copies, not backdrop-filter: in the card Chromium
            // drops the mask of a backdrop blur at 1× pixel density (measured – the whole photo went soft). Only in the photo showing.
            const blurs = !gallery && i === active && [1, 2, 3, 4].map((level) => (
              <Img key={level} src={src} alt="" aria-hidden fill sizes={CARD_SIZES} className={`card-blur-img card-blur-img-${level} object-cover`} style={i === 0 && stay.focalPoint ? { objectPosition: `${stay.focalPoint.x}% ${stay.focalPoint.y}%` } : undefined} />
            ));
            const slideClass = "relative block h-full w-full shrink-0 snap-center snap-always overflow-hidden outline-none";
            if (gallery || preview) {
              return (
                <div key={src} className={slideClass} aria-hidden={(gallery && i !== active) || undefined}>
                  {image}
                  {blurs}
                  {shade}
                </div>
              );
            }
            return (
              <Link
                key={src}
                href={target}
                onNavigate={rememberOrigin}
                onClick={onOpen ? (e) => (e.preventDefault(), onOpen()) : undefined}
                className={slideClass}
                aria-label={i === 0 ? (host && !example ? t("houseWithHost", { title: stay.title, host: firstName(host) }) : stay.title) : undefined}
                aria-hidden={i > 0 || undefined}
                tabIndex={i > 0 ? -1 : undefined}
              >
                {image}
                {blurs}
                {shade}
              </Link>
            );
          })}
        </div>

        {/* The one hover light: a faint warm glow at the bottom edge, over the photo, under the text's gradient (which stays as dark). */}
        {/* Readability, on every card (grid, bands, the Spotlight): in each slide the stepped blur of the lower ~40 % and the darkening in the
            photo's own colour (above). The same on hover. */}

        {capsule && <span className="absolute left-4 top-14 z-10 [text-shadow:none]"><CardStatusChip attention={capsuleDot} calm={capsuleCalm}>{capsule}</CardStatusChip></span>}

        {/* The Spotlight: black over the whole card, the further from the centre the more (set per frame). */}

        {/* The heart (CLAUDE.md "Herz auf House-Karten"): only on the House page's card (gallery) – from 744px no other card has one, in no
            state; saving lives on the House page. Phones unchanged. */}
        {!preview && !calm && !noSave && (
          <div className={cn("absolute right-2 top-2 z-10 flex", !gallery && "md:hidden")}>
            <SaveButton stay={stay} />
          </div>
        )}
        {calm && menu && <div className="absolute right-3 top-3 z-10 flex">{menu}</div>}

        {/* Bottom: title (up to two lines, then an ellipsis), dates · place (one line), the footer. Pointer events pass through to the photo links. */}
        <div hidden={gallery} className={cn("pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-5 text-on-image", houseCardTextShadow)}>
          {/* An area photo as the cover (CLAUDE.md "Bildquellen für Houses"): said honestly, small, bottom left over the title. */}
          {coverIsArea(stay) && <AreaPhotoLabel className="mb-2" />}
          {coverListing(stay)?.domain && <span className={cn(PHOTO_BADGE, "mb-2 w-fit")}>{tModel("photoFrom", { domain: coverListing(stay)!.domain! })}</span>}
          {placeLabel && <span className={cn(PHOTO_BADGE, "mb-2 flex w-fit max-w-full items-center gap-1.5 truncate")}>{placeLabel}</span>}
          {invited && footer === "explore" && <Badge className="mb-2 [text-shadow:none]">{t("cards.invited")}</Badge>}
          {/* A Stream House (CLAUDE.md "Creator-Unterschritte"): said on the card, so nobody who wants quiet lands in one. */}
          {stay.filming === "stream" && <span data-stream-badge className={cn(PHOTO_BADGE, "mb-2 w-fit")}>{tCreator("streamHouse")}</span>}
          {/* "What kind of crew?" (CLAUDE.md "Interessen, Skills, Crew-Art"): a small label, only when the host chose. */}
          {/* An idea (CLAUDE.md "Mock auf ~250 Karten"): "Idea" where a real House shows its kind of crew. */}
          {example && !preview && <span data-idea-badge className={cn(PHOTO_BADGE, "mb-2 w-fit")}>{tIdeas("badge")}</span>}
          {stay.crewMix && !example && <span data-crew-mix={stay.crewMix} className={cn(PHOTO_BADGE, "mb-2 w-fit")}>{tMix(`${stay.crewMix}.card`)}</span>}
          <h3 className={cn(footer === "explore" ? "line-clamp-1" : "line-clamp-2", context === "shelf" && "max-md:line-clamp-1", "text-card-title", cardTitle)}>{stay.title || t("untitledHouse")}</h3>
          {/* What the creator host makes: small icons under the title. */}
          {footer !== "explore" && stay.creator?.formats.length ? <FormatIcons formats={stay.creator.formats} className="mt-1 text-on-image/85" /> : null}
          {/* The House model (CLAUDE.md "House-Modell für Nutzer"): the lifestyle as a small capsule · how long · which room. No label for a
              Crew House – a Hosted House says what the host offers further down. */}
          {footer === "explore" && <ModelLine stay={stay} badge={badge} />}
          {/* Date · Place.short – the city or region, never the country. */}
          {/* Date · Place.short – the city or region, never the country. A Suggested House: "Month Year · City" (an idea, its dates move). */}
          <p className="mt-1 truncate text-small text-on-image/85">
            {dateLine ?? (example ? (stay.datesOpen ? tIdeas("anyMonth") : monthYear) : format.stayDates(stay))}
            {placeShortOf(stay) && ` · ${placeShortOf(stay)}`}
          </p>
          {/* The crew's interests, counted from its members' profiles: "Into: Surf ×3 · Outdoor ×2" (top 3). */}
          {footer === "archive" ? (
            // A profile's Houses (CLAUDE.md "Fremdes Profil – Houses als Explore-Karten"): instead of price and spots one dark-glass badge.
            status && <div className="mt-3 flex [text-shadow:none]">{status}</div>
          ) : footer !== "explore" ? (
            // Your houses: the crew and "N of M" left, the status (or its action) right. A memory: "Lived with · Nov 2026" left, "Do it again" right.
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                {/* The faces only (no empty circles on cards – they're on the House page and Up next). */}
                <CrewFaces stay={stay} crew={crew} />
                {liveDot && <span role="img" aria-label={tHome("unreadNews")} className="size-2 shrink-0 rounded-full bg-accent" />}
                <span className="truncate text-small text-on-image/85">{live ?? tHome("crewOf", { filled: crewInOf(store, stay), total: stay.spotsTotal })}</span>
              </span>
              {status && <span className="pointer-events-auto flex shrink-0 items-center gap-2 [text-shadow:none]">{status}</span>}
            </div>
          ) : (
            <>
              {/* After the title the most important line. Every card has it: without a price, "Price set with crew". */}
              {/* The price and "1 of 6 in" wrap rather than cut: the count drops to the next line when the price is long. */}
              <p className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-body text-on-image">
                <CardPrice as="span" stay={stay} approx={example} className="max-w-full shrink-0 truncate font-semibold" />
                {!example && <span className="shrink-0 whitespace-nowrap text-small text-on-image/85">· {tModel("inLine", { in: crewInOf(store, stay), total: stay.spotsTotal })}</span>}
              </p>
              {offer && (
                <p className="mt-1 truncate text-small text-on-image/85">{tModel("hostOffers", { offer: offer.text })}</p>
              )}
              {/* The note line. Grid: "Anna is in" before the host's note. Shelf: with a personal link the note gives way to it in the footer
                  (a last spot is the "Last spot" label on the photo, no orange line). Spotlight: the host's note only. */}
              {/* The social line (CLAUDE.md "Explore – schlankere Karten"): "Anna is in" / "Hosted by … from your people" – at most 5 lines in all. */}
              {context === "grid" && signal ? <SignalLine signal={signal} size={16} className="mt-1" /> : null}
              {/* On hover (desktop) one more soft line: the crew's interests, the work setup, the host's note, the creator's formats. */}
              {!preview && (stay.workSetup || stay.hostNote || crew.length > 0 || stay.creator?.formats.length) ? (
                <div data-card-extra className="card-extra">
                  <div className="min-h-0 overflow-hidden">
                    {stay.creator?.formats.length ? <FormatIcons formats={stay.creator.formats} className="mt-1 text-on-image/85" /> : null}
                    <CrewIntoLine crew={crew} />
                    {stay.workSetup ? (
                      <p className="mt-1 flex items-center gap-1.5 text-small text-on-image/75">
                        <span aria-hidden className="shrink-0">💻</span>
                        <span className="truncate">{stay.workSetup}</span>
                      </p>
                    ) : (
                      stay.hostNote && (
                        <p className="mt-1 flex items-center gap-1.5 text-small text-on-image/75">
                          <MessageCircle className="size-3.5 shrink-0" aria-hidden />
                          <span className="truncate">{stay.hostNote}</span>
                        </p>
                      )
                    )}
                  </div>
                </div>
              ) : null}
              {/* Grid: the compact crew, 12px under the note. Shelf: a footer only for a personal link (or an action like "Join them").
                  Spotlight: no footer, no socials. */}
              {/* An example: no faces – quietly how many it's for. */}
              {/* A Suggested House: nobody in it yet – "Be the first", or how many want to go once someone does. */}
              {/* A Suggested House: two ways in – start it yourself (the review of Start a House) or find people for it. */}
              {/* An idea (CLAUDE.md "Explore – Ideas for you"): no buttons – the whole card opens it; nobody hosts it yet. */}
              {example && !preview && <p data-start-idea className="mt-2 truncate text-small font-semibold text-on-image">{tIdeas("startIt")}</p>}
              {context === "grid" && host && !example && (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <CompactCrew stay={stay} crew={crew} urgent={urgent} facesOnly />
                  {status && <span className="pointer-events-auto flex shrink-0 items-center [text-shadow:none]">{status}</span>}
                </div>
              )}
              {context === "shelf" && (signal || status) && (
                <div className="mt-3 flex items-center justify-between gap-3">
                  {signal ? <SignalLine signal={signal} size={22} /> : <span />}
                  {status && <span className="pointer-events-auto flex shrink-0 items-center [text-shadow:none]">{status}</span>}
                </div>
              )}
            </>
          )}
        </div>

        {photos.length > 1 && !calm && context === "grid" && (
          <>
            {/* Desktop: ‹ › while hovering (or focused); phones swipe. */}
            {active > 0 && (
              <IconButton variant="onImage" size={arrowSize} onClick={() => step(-1)} aria-label={t("cards.prevPhoto")} className={cn(PHOTO_ARROW, "left-4")}>
                <ChevronLeft className="size-4.5" strokeWidth={2.5} aria-hidden />
              </IconButton>
            )}
            {active < photos.length - 1 && (
              <IconButton variant="onImage" size={arrowSize} onClick={() => step(1)} aria-label={t("cards.nextPhoto")} className={cn(PHOTO_ARROW, "right-4")}>
                <ChevronRight className="size-4.5" strokeWidth={2.5} aria-hidden />
              </IconButton>
            )}
            {/* The House page (gallery): a counter "1 / 3" in dark glass instead of the dots. */}
            {gallery && photos.length > 1 && (
              <span aria-live="polite" className="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-(--spot-arrow-bg) px-2.5 py-1 text-small tabular-nums text-on-image backdrop-blur-md">
                {tLightbox("counter", { index: active + 1, total: photos.length })}
              </span>
            )}
            {/* Dots: the current photo; each one jumps there (a taller hit area than the dot itself). */}
            {!gallery && (
              <div className="absolute inset-x-0 bottom-2 flex justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100">
                {photos.map((src, i) => (
                  <button key={src} type="button" onClick={() => scrollTo(i)} aria-label={t("cards.showPhoto", { number: i + 1, count: photos.length })} aria-current={i === active || undefined} data-no-tooltip className="flex h-5 items-center px-0.5">
                    <span className={cn("block h-1 rounded-full transition-all", i === active ? "w-3 bg-on-image" : "w-1 bg-on-image/50")} />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {/* The inner edge: the card's own outline (the notch's path, set by useNotchClip) drawn 2px wide inside the clipped layer – the clip cuts
            the outer half away, 1px stays inside. No size change, no layout shift; ink 12 % on light ground, white 8 % in a dark band. */}
        <svg aria-hidden data-card-edge className="card-edge pointer-events-none absolute inset-0 z-30 size-full overflow-visible">
          <path fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      </div>
      {/* The heart's 40px hit area top right takes 48px; the tab stops 16px short of it. */}
      {example && notch !== "none" ? (
        <CardTab content={<IdeaTabContent ids={stay.interestedIds ?? []} count={SHOW_MOCK_INTEREST ? Math.max(stay.interestedIds?.length ?? 0, stay.interested ?? 0) : (stay.interestedIds?.length ?? 0)} />} className="max-w-[calc(100%-64px)]" />
      ) : (
        tabPerson && <CardTab host={tabPerson} label={notch === "you" ? tHome("you") : undefined} linked={tabLinked} className="max-w-[calc(100%-64px)]" />
      )}
      {/* An Unsplash cover on show: a small ⓘ bottom right on the picture, its tooltip the credit (CLAUDE.md "Cover-Bilder"). */}
      {!gallery && stay.cover?.source === "unsplash" && stay.cover.photographerName && photos[active] === stay.cover.url && (
        <span
          tabIndex={0}
          role="img"
          aria-label={tCover("creditPlain", { name: stay.cover.photographerName })}
          data-tooltip-info={tCover("creditPlain", { name: stay.cover.photographerName })}
          data-cover-info
          className="absolute bottom-3 right-3 z-30 grid size-6 place-items-center rounded-full bg-(--image-badge) text-on-image backdrop-blur-md"
        >
          <Info aria-hidden className="size-3.5" strokeWidth={2.25} />
        </span>
      )}
      {/* The light on the ground under the card, on hover (behind the card, 8px under its edge). */}
    </article>
  );
}

/** footer="status", nothing to do: a chip in dark glass (like IconButton onImage), white text; `attention` adds the orange dot. */
/**
 * Every badge on a photo (CLAUDE.md "Foto-Badges"): black 45 % + blur 12px, fully round, 6/12px inside, white 600. Utilities, not only the
 * .photo-badge class, so no other class can drop the ground.
 */
export const PHOTO_BADGE = "photo-badge inline-flex items-center rounded-full bg-(--image-badge) px-3 py-1.5 text-small font-semibold leading-none text-on-image backdrop-blur-[12px] [text-shadow:none]";

export function CardStatusChip({ children, attention = false, calm = false }: { children: ReactNode; attention?: boolean; /** A neutral dot instead of the orange one ("Last spot", CLAUDE.md "breite Karte nur für echten letzten Platz") */ calm?: boolean }) {
  return (
    <span className={cn(PHOTO_BADGE, "shrink-0 gap-1.5 whitespace-nowrap")}>
      {attention && <span aria-hidden className={cn("size-1.5 rounded-full", calm ? "bg-on-image/80" : "bg-accent")} />}
      {children}
    </span>
  );
}

/** footer="status", something to do: a light glass button with its text ("Answer", "Pay", "Review 4"); it opens the action, not the card. */
export function CardStatusAction({ children, onClick, dot = true }: { children: ReactNode; onClick: () => void; /** The orange dot of a task; off for an offer ("Join them") */ dot?: boolean }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      className="press inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-on-image/80 px-3.5 text-small font-semibold text-stage shadow-[0_1px_2px_rgba(0,0,0,0.12)] backdrop-blur-md transition-colors duration-150 hover:bg-on-image"
    >
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-accent" />}
      {children}
    </button>
  );
}

/** Flips to visible the first time the element nears the viewport – never back. */
function useRevealOnce<T extends Element>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "10%" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, visible] as const;
}

/** "Anna is in" / "Hosted by Tom from your people": the one personal link, with that person's face. */
function SignalLine({ signal, size, className }: { signal: NonNullable<ReturnType<typeof usePeopleSignal>>; size: 16 | 22; className?: string }) {
  const tPeople = useTranslations("people.signal");
  return (
    <p className={cn("flex min-w-0 items-center gap-1.5 text-small font-semibold text-on-image", className)}>
      <PersonPhoto src={signal.user.photos[0]} alt="" name={signal.user.name} size={size} className={cn("shrink-0 border border-on-image/60", size === 22 ? "size-5.5" : "size-4")} />
      <span className="truncate">{signal.role === "host" ? tPeople("hostedBy", { name: firstName(signal.user) }) : tPeople("isIn", { name: firstName(signal.user), others: signal.count - 1, count: signal.count })}</span>
    </p>
  );
}

/** At most three faces, 26px, overlapping 8px, a 2px dark ring – your people first, then in the order they joined (the host isn't special);
 *  never an empty circle, a host dot or a "+n" bubble. Faces as the viewer may see them (config/privacy.ts). */
function CrewFaces({ stay, crew }: { stay: Stay; crew: User[] }) {
  const faceOf = useCrewFaceOf(stay);
  const people = new Set(useYourPeople().map((p) => p.user.id));
  const shown = crew
    .filter((member) => faceOf(member) !== "hidden")
    .toSorted((a, b) => Number(people.has(b.id)) - Number(people.has(a.id)))
    .slice(0, 3);
  if (shown.length === 0) return null;
  return (
    <span className="flex shrink-0 -space-x-2">
      {shown.map((member) => (
        <span key={member.id} className="block size-6.5 overflow-hidden rounded-full ring-2 ring-(--image-ring)">
          <PersonPhoto src={member.photos[0]} alt={faceOf(member) === "blurred" ? "" : firstName(member)} size={26} className={cn("size-full", faceOf(member) === "blurred" && "blur-[2px]")} />
        </span>
      ))}
    </span>
  );
}

/** The grid's crew line: the faces, then 15px "2 of 4 in" · "1 spot left" (orange, semibold) · "Just opened · 3 spots" · "Crew complete". */
function CompactCrew({ stay, crew, urgent, facesOnly = false }: { stay: Stay; crew: User[]; /** false before the launch and in the beta: no orange "1 spot left" */ urgent: boolean; /** "x of y in" stands in the price line already – only what's special here */ facesOnly?: boolean }) {
  const t = useTranslations("common.ui.crewLine");
  const store = useStore();
  const filled = Math.max(crewInOf(store, stay), 1);
  const open = openSpots(stay);
  // One hint, not two (CLAUDE.md "Explore – breite Karte nur für echten letzten Platz"): a last spot shows "Last spot" on the photo and the
  // usual "3 of 4 in" here; two spots left say so ("2 spots left") – both in the line's normal colour, never orange.
  // The flowing House (CLAUDE.md "Fließendes House"): no whole room from the start, but a room later – "1 room from Feb 10".
  const roomHint = useRoomHint(stay);
  const f = useFormat();
  const text = roomHint ? t("roomFrom", { count: roomHint.count, date: f.day(roomHint.from) }) : filled >= stay.spotsTotal ? t("complete") : open === 2 && urgent && filled > 1 ? t("left", { count: open }) : filled <= 1 ? t("justOpened", { count: open }) : t("partial", { filled, total: stay.spotsTotal });
  return (
    <span className="flex min-w-0 items-center gap-2">
      <CrewFaces stay={stay} crew={crew} />
      {(!facesOnly || roomHint || filled >= stay.spotsTotal || (open === 2 && urgent && filled > 1)) && <span className="whitespace-nowrap text-body text-on-image/90">{text}</span>}
    </span>
  );
}

/** "Focus · 1 month · own room": the lifestyle as a small capsule on the photo, then how long and which room. */
/** "Into: Surf ×3 · Outdoor ×2" – the top 3 interests of the crew (lib/crewProfile); nothing when nobody said. */
function CrewIntoLine({ crew }: { crew: readonly User[] }) {
  const t = useTranslations("crewProfile");
  const name = useIntoName();
  const top = crewInterests(crew, 3);
  if (top.length === 0) return null;
  return (
    <p data-crew-into className="mt-1 truncate text-small text-on-image/85">
      {t("cardLine", { list: top.map((c) => (c.count > 1 ? t("times", { name: name(c.key), count: c.count }) : name(c.key))).join(" · ") })}
    </p>
  );
}

function ModelLine({ stay, badge }: { stay: Stay; badge?: string }) {
  const t = useTranslations("house.model");
  const tCommon = useTranslations("common");
  const living = livingOf(stay);
  // The badge: who + what (CLAUDE.md "Themes in drei Ebenen") – at most two words; without either the lifestyle.
  const taxonName = useTaxonName();
  const taxa = taxaOf(stay).slice(0, 2).map(taxonName).join(" · ");
  // How long: the House's own length in words (the nearest step – "2 months", "3 weeks"); without dates the living form's word.
  const nights = Math.round((Date.parse(stay.endDate) - Date.parse(stay.startDate)) / 86_400_000);
  const length = nights > 0 ? tCommon(`durationSteps.${DURATION_STEPS[nearestDurationStep(nights)].key}`) : t(`duration.${living.duration}`);
  return (
    <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-small text-on-image/85">
      <span className="shrink-0 rounded-full bg-on-image/18 px-2 py-0.5 font-semibold text-on-image [text-shadow:none]">{badge ?? (taxa || t(`lifestyles.${lifestyleOf(stay)}.name`))}</span>
      <span className="truncate">
        · {length}
        {/* Only "shared room" is said (CLAUDE.md "Explore – schlankere Karten"): an own room is the normal case. */}
        {living.room === "shared" && <> · {t("room.shared")}</>}
      </span>
    </p>
  );
}

/** "Area photo": a small glass capsule on a photo from Simpulo's area library (own photos carry none). */
export function AreaPhotoLabel({ className }: { className?: string }) {
  const t = useTranslations("house.model");
  return <span className={cn(PHOTO_BADGE, "w-fit", className)}>{t("areaPhoto")}</span>;
}
