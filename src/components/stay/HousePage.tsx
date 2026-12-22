"use client";

import type { CSSProperties } from "react";
import { HOUSE_CARD_ASPECT, HOUSE_CARD_VARS } from "@/config/explore";
import { profilePhotoFor } from "@/lib/privacy";

// The published House page (CLAUDE.md "House-Detailseite neu"), one layout for every width:
//   – a fixed head row: ‹ Back · the action capsule (sticky, the WHOLE capsule is the button – getHouseCta) · ♡ ⤴ ⋯;
//   – one centred container (~1200px) for the whole page: the hero – the cover 4:3 (sticky while the right side is longer) and the head
//     (theme · vibe, title, dates · nights · place, kind · rooms · amenities, "The crew · x of y" as a list with open spots);
//   – for the host a narrow "N requests to review" card under the hero;
//   – then one column (~720px): About · The place · Rooms & costs · House rules · Earlier seasons; "More houses like this" after it.
// Phones: the capsule is a fixed bar at the bottom.
import { Img } from "@/components/ui/Img";
import { HousePhotos } from "@/components/stay/HousePhotos";
import { canSeePlaceUrl } from "@/lib/placeAccess";
import { useHydrated } from "@/lib/useHydrated";
import { cardCoverOf, COVER_PHOTO_POOLS, coverCreditOf } from "@/lib/covers/getHouseCover";
import { externalShares, priceForMember } from "@/lib/pricing";
import { hasRoomTiers } from "./useRoomPrices";
import { ShareBreakdown } from "@/components/ui/ShareBreakdown";
import { BadgeCheck, ChevronDown, ChevronLeft, ChevronRight, Lock, MessageCircle, Share, Repeat, TriangleAlert, Video } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { CountBadge } from "@/components/ui/CountBadge";
import { getHouseCta, type HouseCta } from "@/lib/houseCta";
import { hostManageHref } from "@/lib/houseTasks";
import { memberStage } from "@/lib/joinFlow";
import { HostOffersCard } from "./HouseDesktop";
import { HouseRooms } from "./HouseRooms";
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { buttonStyles } from "@/components/ui/ActionButton";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useViewerPrice } from "@/components/ui/PriceLine";
import { SaveButton } from "@/components/ui/SaveButton";
import { useCrewFaceOf } from "@/components/ui/useCrewFaces";
import { accommodationOf } from "@/config/accommodation";
import { livingOf as personLivingOf } from "@/config/living";
import { useFormat } from "@/i18n/format";
import { joinModeOf, lifestyleOf } from "@/lib/houseModel";
import { useHouseOrigin } from "@/lib/houseOrigin";
import { useIntoName } from "@/components/profile/IntoSkills";
import { crewInterests } from "@/lib/crewProfile";
import { crewThreadId } from "@/lib/links";
import { placeStatusOf } from "@/lib/placeStatus";
import { crewInOf, isCrewMember, isInvitedTo, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { isVerified } from "@/lib/verification";
import { cn, firstName, housePhotos, openSpots, stayNights } from "@/lib/utils";
import { LivedHere } from "./HouseDesktop";
import { EarlierSeasons } from "./EarlierSeasons";
import { useFormatCredit } from "@/components/formats/useFormatCredit";
import { ManageRequestDialog, RequestDialog, type RequestPanelSend } from "./RequestPanel";
import { confirmedCount, isGroup, membersOf, missed } from "@/lib/groupRequest";
import { useNow } from "@/lib/useNow";

/** The head row's round buttons (♡ ⤴ ⋯): the home page's Saved/Theme style – the floating material, one height with the bar. */
export const HEAD_ROUND = "material float-press grid size-11 shrink-0 place-items-center rounded-full text-ink md:size-(--float-top-h) [&_svg]:size-[18px]";

interface HousePageProps {
  /** ?archive=1: a past House – no booking, the crew as "{n} lived here" */
  archive?: boolean;
  stay: Stay;
  host?: User;
  crew: User[];
  /** The other states' action (invite, waitlist offer, an example's …) – StayDetail's, when the capsule can't say it itself */
  cta: ReactNode;
  /** The plain request as a sheet (phones, and wherever the pop-up can't open) */
  onRequest?: () => void;
  /** The plain request as the pop-up – after sign-in, quick intro and ID check */
  onOpenRequest?: (open: () => void) => void;
  onSendRequest?: RequestPanelSend;
  /** "Pay your share" – the move-in sheet */
  onPay?: () => void;
  /** "Notify me" on a full House – the waitlist or a saved search */
  onNotify?: () => void;
  /** The viewer may start the plain request here (requests open, no special state) */
  canRequest?: boolean;
  onShare?: () => void;
  /** "⋯": Show QR code · Report (StayDetail's menu, buttonClassName HEAD_ROUND) */
  moreMenu?: ReactNode;
  /** 💬 beside the host */
  onMessageHost?: () => void;
  /** "You're already in Founder Lisbon on these dates" */
  conflict?: ReactNode;
  /** Lines that used to stand by the action (waitlist, reserved, women only …) */
  notice?: ReactNode;
  note?: ReactNode;
  /** What applies only to you (an invite, your share, a photo request …) – over the sections */
  personal?: ReactNode;
  /** Under "About this House": an open vote of the crew */
  extras?: ReactNode;
  after?: ReactNode;
}

/** The page's ONE width (CLAUDE.md "House-Detailseite neu"): the head row, the hero and the sections share it – centred, ~1200px. */
const HOUSE_WIDTH = "mx-auto w-[min(calc(100%-2*var(--page-gutter)),1200px)]";

/** An auto-started House (CLAUDE.md "Find people – Auto-Start"): "Forming" – only its members see it; a member's "Open it" makes it request
 *  to join and lists it on Explore. */
function FormingBanner({ stay }: { stay: Stay }) {
  const t = useTranslations("house.forming");
  const store = useStore();
  const me = store.currentUserId;
  const member = me !== null && isCrewMember(store, stay, me);
  if (!member) return null;
  return (
    <div data-forming className="flex flex-wrap items-center justify-between gap-3 rounded-(--card-radius) bg-(--surface) p-5 shadow-(--shadow-sm)">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-body font-semibold text-ink">{t("title")}</span>
        <span className="text-small text-muted">{t("line")}</span>
      </span>
      <button type="button" onClick={() => store.openFormingHouse(stay.id)} className={buttonStyles("primary")}>
        {t("open")}
      </button>
    </div>
  );
}

export function HousePage({ archive = false, stay, host, crew, cta, onRequest, onOpenRequest, onSendRequest, onPay, onNotify, canRequest = false, onShare, moreMenu, onMessageHost, conflict, notice, note, personal, extras, after }: HousePageProps) {
  const capsule = archive ? null : <ActionCapsule stay={stay} cta={cta} canRequest={canRequest} onRequest={onRequest} onOpenRequest={onOpenRequest} onSendRequest={onSendRequest} onPay={onPay} onNotify={onNotify} />;
  return (
    <div data-house-page className="flex flex-col">
      <HouseHeadBar stay={stay} capsule={capsule} onShare={onShare} moreMenu={moreMenu} />
      {/* Phones: the head row is fixed over the page (the mobile header steps aside) – this keeps its room; from 744px main keeps it (--header-h). */}
      <div aria-hidden className="h-[calc(var(--band-h)+72px)] md:hidden" />
      <div className={cn(HOUSE_WIDTH, "flex flex-col gap-(--section-gap) pt-2 md:pt-3")}>
        {stay.forming && <FormingBanner stay={stay} />}
        <HouseHero stay={stay} crew={crew} archive={archive} conflict={conflict} onMessageHost={onMessageHost} />
        {!archive && <HostRequestsCard stay={stay} />}
        {(notice || note || personal) && (
          <div data-house-notes className="flex max-w-[720px] flex-col gap-3 text-body text-muted">
            {notice && <p>{notice}</p>}
            {note && <p>{note}</p>}
            {personal}
          </div>
        )}
        {/* One column (CLAUDE.md "House-Detailseite neu"): About · The place · Rooms & costs · House rules · Earlier seasons. */}
        <div data-house-sections className="flex max-w-[720px] flex-col gap-12">
          <AboutHouse stay={stay} crew={crew} />
          {extras}
          <PlaceSection stay={stay} />
          {!archive && <RoomsCostsSection stay={stay} />}
          <HouseRulesSection stay={stay} />
          <EarlierSeasons stay={stay} />
        </div>
        {after}
        {/* The pool picture's credit (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools"): small at the page's foot, never on cards. */}
        {COVER_PHOTO_POOLS && <PoolCredit src={housePhotos(stay, host ?? undefined)[0]} />}
      </div>
      {/* Phones: the capsule as a fixed bar at the bottom, over the tab bar – the page keeps its room. */}
      {capsule && (
        <>
          <div aria-hidden className="h-24 md:hidden" />
          <div data-house-bottom-capsule className="fixed inset-x-3 bottom-[max(calc(var(--tabbar-clear)+12px),calc(var(--safe-bottom)+12px))] z-40 flex justify-center md:hidden">
            {capsule}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * The fixed head row (CLAUDE.md "House-Detailseite neu"): ‹ Back · the action capsule in the middle (from 744px, always visible while
 * scrolling) · ♡ ⤴ ⋯ – the page's width. Its own ground: the page's tone with a light blur, a fine line only once the page is scrolled. Its
 * mark (data-house-head-bar) hides the global top bar and the phone's header (globals.css).
 */
function HouseHeadBar({ stay, capsule, onShare, moreMenu }: { stay: Stay; capsule: ReactNode; onShare?: () => void; moreMenu?: ReactNode }) {
  const t = useTranslations("house.page.detail");
  const router = useRouter();
  // The contextual back (CLAUDE.md "House-Detail"): the page the visitor came from – "‹ Explore" until it's known after mount.
  const origin = useHouseOrigin();
  const backHref = origin?.href ?? "/houses";
  const back = (e: MouseEvent) => {
    e.preventDefault();
    // Straight from the origin: history.back() returns there with its scroll position; otherwise the origin itself.
    if (origin?.direct && window.history.length > 1) router.back();
    else router.push(backHref);
  };
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 0);
    // The scroll offset is the browser's – read after mount (CLAUDE.md "Hydration").
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <div
      data-house-head-bar
      data-scrolled={scrolled || undefined}
      className={cn(
        "fixed inset-x-0 top-0 z-40 bg-[color-mix(in_srgb,var(--bg)_86%,transparent)] pb-3 pt-[calc(var(--band-h)+12px)] backdrop-blur-md transition-[border-color] duration-150 md:pb-4",
        "border-b",
        scrolled ? "border-line" : "border-transparent",
      )}
    >
      <div className={cn(HOUSE_WIDTH, "grid grid-cols-[1fr_auto_1fr] items-center gap-3")}>
        <Link href={backHref} onClick={back} className="material float-press inline-flex h-11 items-center gap-0.5 justify-self-start rounded-full pl-2.5 pr-4 text-body font-medium text-ink md:h-(--float-top-h)">
          <ChevronLeft aria-hidden className="size-[18px]" />
          {t(`backTo.${origin?.origin ?? "explore"}`)}
        </Link>
        <div className="min-w-0 max-md:hidden">{capsule}</div>
        <div className="flex items-center gap-2 justify-self-end max-md:col-start-3">
          <SaveButton stay={stay} variant="surface" className={HEAD_ROUND} />
          {onShare && (
            <button type="button" onClick={onShare} aria-label={t("share")} className={HEAD_ROUND}>
              <Share aria-hidden />
            </button>
          )}
          {moreMenu}
        </div>
      </div>
    </div>
  );
}

/**
 * The action capsule (CLAUDE.md "House-Detailseite neu"): "€X pp · N spots left · date | Action" – the WHOLE capsule is one button, its
 * action from getHouseCta: Request to join / Join · Requested (a tap shows the request – details, cancel) · Pay your share · Open chat ·
 * Manage House (+ a badge of open requests) · Notify me (full). Invite only: the same line, no button. Every other state (an invite, a
 * waitlist offer, an example …): the line and StayDetail's own action.
 */
function ActionCapsule({ stay, cta, canRequest, onRequest, onOpenRequest, onSendRequest, onPay, onNotify }: { stay: Stay; cta: ReactNode; canRequest: boolean; onRequest?: () => void; onOpenRequest?: (open: () => void) => void; onSendRequest?: RequestPanelSend; onPay?: () => void; onNotify?: () => void }) {
  const t = useTranslations("house.page.detail");
  const tCta = useTranslations("house.page.detail.cta");
  const tCommon = useTranslations("common");
  const store = useStore();
  const router = useRouter();
  const hydrated = useHydrated();
  const format = useFormat();
  const price = useViewerPrice(stay);
  const [panel, setPanel] = useState(false);
  const [details, setDetails] = useState(false);
  const [manage, setManage] = useState(false);
  const now = useNow();

  // The viewer is the browser's – the server and the first render see a visitor (CLAUDE.md "Hydration").
  const me = hydrated ? store.currentUserId : null;
  const isHost = me !== null && me === stay.hostId;
  const mine = me ? store.joinRequests.findLast((r) => r.stayId === stay.id && r.userId === me) : undefined;
  const isIn = !isHost && me !== null && (mine?.status === "accepted" || isCrewMember(store, stay, me));
  const asked = !isHost && (mine?.status === "pending" || mine?.status === "waitlist_requested");
  const stage = memberStage(store, stay, me);
  const inCrew = crewInOf(store, stay);
  const left = Math.max(0, Math.min(openSpots(stay), stay.spotsTotal - inCrew));
  const mode = joinModeOf(stay);
  const openRequests = store.joinRequests.filter((r) => r.stayId === stay.id && (r.status === "pending" || r.status === "waitlist_requested")).length;
  const action: HouseCta = getHouseCta({
    isHost,
    isIn,
    asked,
    paymentDue: stage === "payment_due" && Boolean(onPay),
    spotsLeft: left,
    joinMode: mode,
    invited: me !== null && isInvitedTo(store, stay.id),
    canRequest: canRequest && Boolean(onRequest || onOpenRequest),
    openRequests,
  });

  const closePanel = useCallback(() => setPanel(false), []);
  const startRequest = () => {
    // The centred pop-up (phones: a bottom sheet) – after sign-in, quick intro and ID check; without it the old sheet.
    if (mode === "open") {
      // Open: straight in – the same gates. A Content house asks "I'm OK being filmed in shared spaces" first – through the pop-up.
      if (onOpenRequest && stay.contentHouse && onSendRequest) return onOpenRequest(() => setPanel(true));
      if (onOpenRequest) return onOpenRequest(() => store.joinOpenHouse(stay.id));
      return onRequest?.();
    }
    if (onOpenRequest && onSendRequest) return onOpenRequest(() => setPanel(true));
    onRequest?.();
  };
  const run = () => {
    switch (action.kind) {
      case "request":
      case "join":
        return startRequest();
      case "requested":
        return setDetails(true);
      case "pay":
        return onPay?.();
      case "chat":
        return router.push(`/messages/${crewThreadId(stay.id)}`);
      case "manage":
        return router.push(hostManageHref(stay, action.badge ? "requests" : undefined));
      case "notify":
        return onNotify?.();
    }
  };

  // "Free to ask" only while it's true: never once you're in or have paid (CLAUDE.md "House-Detailseite neu").
  const freeToAsk = !isHost && !isIn && stage === null;
  const priceInfo = [t("priceLine", { price: price.amount ?? price.label, est: price.estimated ? "yes" : "no" }), t("includesFee"), ...(price.cap ? [t("max", { price: price.cap })] : []), ...(price.atCrew ? [tCommon("priceAtCrew", { count: price.atCrew })] : []), ...(freeToAsk ? [t("payAfter")] : [])].join(" · ");
  const label = action.kind === "other" ? null : tCta(action.kind);
  const info = (
    <span className="flex min-w-0 items-center gap-2 pl-3 text-small text-muted md:pl-4">
      <span className="whitespace-nowrap" data-tooltip-info={priceInfo}>
        <span className="text-body font-semibold tabular-nums text-ink">{price.amount ?? price.label}</span>
        {price.amount && <span>{` ${price.estimated ? `${tCommon("pp")} ${tCommon("estimated")}` : tCommon("pp")}`}</span>}
        {price.atCrew && <span data-price-at-crew>{` ${tCommon("priceAtCrewShort", { count: price.atCrew })}`}</span>}
      </span>
      <span aria-hidden>·</span>
      <span className="whitespace-nowrap">{left > 0 ? t("spotsLeft", { count: left }) : t("crewComplete")}</span>
      <span aria-hidden className="max-lg:hidden">·</span>
      <span className="whitespace-nowrap max-lg:hidden">{format.stayDates(stay)}</span>
    </span>
  );
  const shell = "material flex h-12 max-w-full items-center gap-3 rounded-full p-1 shadow-(--float-shadow) md:h-(--float-top-h)";
  const pill = "relative inline-flex h-full shrink-0 items-center whitespace-nowrap rounded-full px-4 text-small font-semibold";

  let capsule: ReactNode;
  if (action.kind === "other")
    capsule = (
      <div data-house-capsule="other" role="region" aria-label={tCta("region")} className={cn(shell, "overflow-x-auto [scrollbar-width:none] md:overflow-visible")}>
        {info}
        <span className="flex h-full shrink-0 items-center [&>*]:h-full [&>*]:whitespace-nowrap [&>*]:px-4 [&>*]:text-small [&_svg]:hidden">{cta}</span>
      </div>
    );
  else if (action.kind === "inviteOnly")
    capsule = (
      <div data-house-capsule="inviteOnly" role="region" aria-label={tCta("region")} className={shell}>
        {info}
        <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap pr-4 text-small text-muted">
          <Lock aria-hidden className="size-3.5" strokeWidth={2} />
          {label}
        </span>
      </div>
    );
  else {
    const strong = action.kind === "request" || action.kind === "join" || action.kind === "pay" || action.kind === "chat" || action.kind === "manage";
    capsule = (
      // The WHOLE capsule is the button – the price, the spots and the date say what it is about, the pill what it does.
      <button type="button" onClick={run} data-house-capsule={action.kind} data-preview-action aria-haspopup={action.kind === "request" || action.kind === "requested" ? "dialog" : undefined} className={cn(shell, "float-press group cursor-pointer text-left")}>
        {info}
        <span className={cn(pill, strong ? buttonStyles("brand", "sm") : buttonStyles("secondary", "sm"), "pointer-events-none")}>
          {label}
          {action.badge ? <CountBadge count={action.badge} inline label={tCta("badge", { count: action.badge })} className="ml-2" /> : null}
        </span>
      </button>
    );
  }

  const group = mine && isGroup(mine) ? mine : undefined;
  const out = group && now !== null ? membersOf(group).filter((m, i) => i > 0 && missed(m, group, now)) : [];
  const outName = out[0]?.userId ? store.users.find((u) => u.id === out[0].userId) : undefined;
  const hostUser = store.users.find((u) => u.id === stay.hostId);
  return (
    <>
      {capsule}
      {panel && onSendRequest && <RequestDialog stay={stay} left={left} onSend={mode === "open" ? (_req, done) => { store.joinOpenHouse(stay.id); done(); } : onSendRequest} onClose={closePanel} />}
      {manage && group && <ManageRequestDialog stay={stay} request={group} onClose={() => setManage(false)} />}
      {/* "Requested": what was sent and how it stands – cancel it, or manage the group. */}
      <Sheet open={details} onClose={() => setDetails(false)} title={tCta("requestedTitle")} narrow>
        <div data-request-details className="flex flex-col gap-4">
          <p className="text-body text-ink">{group ? (out.length ? t("groupMissed", { name: outName ? firstName(outName) : "" }) : t("groupSent", { confirmed: confirmedCount(group), total: membersOf(group).length })) : tCta("requestedText", { host: hostUser ? firstName(hostUser) : "" })}</p>
          {mine?.message?.trim() && <p className="rounded-2xl bg-(--fill) p-4 text-body text-ink">{mine.message}</p>}
          <div className="flex flex-wrap gap-2">
            {group && (
              <button type="button" onClick={() => { setDetails(false); setManage(true); }} className={buttonStyles("secondary")}>
                {t("manage")}
              </button>
            )}
            <button type="button" onClick={() => { store.withdrawRequest(stay.id); setDetails(false); }} className={buttonStyles("secondary")}>
              {tCta("cancelRequest")}
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

/** The host's open requests as a narrow card under the hero (CLAUDE.md "House-Detailseite neu") – none, no card. */
function HostRequestsCard({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.detail.cta");
  const store = useStore();
  const hydrated = useHydrated();
  if (!hydrated || store.currentUserId !== stay.hostId) return null;
  const open = store.joinRequests.filter((r) => r.stayId === stay.id && (r.status === "pending" || r.status === "waitlist_requested")).length;
  if (open === 0) return null;
  return (
    <Link href={hostManageHref(stay, "requests")} data-host-requests className="flex max-w-[720px] items-center justify-between gap-3 rounded-(--card-radius) bg-(--surface) px-5 py-4 shadow-(--shadow-sm) transition-transform duration-150 hover:scale-[0.99]">
      <span className="flex items-center gap-3 text-body font-semibold text-ink">
        <span aria-hidden className="size-2 rounded-full bg-(--badge-red)" />
        {t("requestsToReview", { count: open })}
      </span>
      <ChevronRight aria-hidden className="size-5 text-muted" />
    </Link>
  );
}

/**
 * The hero (CLAUDE.md "House-Detailseite neu"): left only the cover 4:3 with its gallery counter, no text on it – sticky while the right
 * side is longer; right the theme · vibe, the title, dates · nights · place, kind · rooms · amenities and "The crew · x of y" as a list.
 * No price here – it stands in the capsule.
 */
function HouseHero({ stay, crew, archive, conflict, onMessageHost }: { stay: Stay; crew: User[]; archive: boolean; conflict?: ReactNode; onMessageHost?: () => void }) {
  const tModel = useTranslations("house.model");
  const tAmen = useTranslations("house.page.detail.place.amenities");
  const credit = useFormatCredit();
  const tPlace = useTranslations("house.page.detail.placeLine");
  const format = useFormat();
  const city = stay.location.city || stay.city || stay.region.split(",")[0];
  const place = stay.location.area ? `${stay.location.area}, ${city}` : city;
  const cover = cardCoverOf(stay);
  // The gallery: the cover first, then the House's other photos (never a listing's picture – housePhotos leaves those out).
  const photos = [...new Set([...(cover ? [cover.src] : []), ...housePhotos(stay)])];
  const kind = accommodationOf(stay.accommodationType);
  const pStatus = placeStatusOf(stay);
  // Typ · Plätze · Ausstattung (CLAUDE.md "Preisaufteilung + Wahl-Reihenfolge" › C).
  const facts = [
    kind ? tPlace("kindOf", { kind: kind.type.label.charAt(0).toUpperCase() + kind.type.label.slice(1) }) : tPlace("kindOpen"),
    stay.spotsTotal > 0 ? tPlace("spots", { count: stay.spotsTotal }) : null,
    ...(stay.amenities ?? []).slice(0, 4).map((a) => tAmen(a)),
    pStatus === "booked" ? tPlace("statusBooked") : pStatus === "crew_decides" ? tPlace("statusTogether") : null,
  ].filter(Boolean);
  const tags = [stay.customVibe?.trim() || format.vibe(stay.vibe), tModel(`lifestyles.${lifestyleOf(stay)}.name`)];
  return (
    <div data-house-hero data-house-card-size style={HOUSE_CARD_VARS as CSSProperties} className="grid gap-(--card-gap) md:grid-cols-[var(--row-card-w)_minmax(0,1fr)] md:gap-10">
      {/* The cover = an Explore card (HOUSE_CARD_ASPECT, the row card's width, its rounding: 6 % of the width, 14–22px like --card-r); the right column starts at its top. Sticky while
          the right side is longer: the cell stretches, the cover sticks under the head row. */}
      <div className="md:self-stretch">
        <div data-house-cover style={{ aspectRatio: HOUSE_CARD_ASPECT }} className="relative w-full overflow-hidden rounded-[clamp(14px,calc(var(--row-card-w)*0.06),22px)] bg-(--fill) md:sticky md:top-[calc(var(--band-h)+var(--float-top-h)+44px)]">
          {photos.length > 1 ? (
            <HousePhotos photos={photos} title={stay.title} />
          ) : (
            cover && <Img src={cover.src} alt="" fill priority sizes="(min-width: 744px) 30vw, 90vw" className="object-cover" style={cover.focal ? { objectPosition: `${cover.focal.x}% ${cover.focal.y}%` } : undefined} />
          )}
        </div>
      </div>
      <div data-house-head className="flex min-w-0 flex-col gap-3">
        {/* No join mark here (the lone "Request" top right): the action comes only from the capsule. */}
        <ul aria-label={tModel("tagsLabel")} className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li key={tag} className="panel-cap cursor-default">
              {tag}
            </li>
          ))}
        </ul>
        <h1 id="house-title" className="line-clamp-2 pb-[0.1em] text-h1 text-ink [text-wrap:balance]">
          {stay.title}
        </h1>
        <p className="text-body-lg text-muted">
          {stay.datesOpen ? `${format.stayDatesLong(stay)} · ${place}` : `${format.stayDatesLong(stay)} · ${format.nights(stayNights(stay))} · ${place}`}
        </p>
        <p data-house-place-line className="text-small text-muted">
          {facts.join(" · ")}
        </p>
        {stay.formatHostId && (
          <p data-format-credit className="flex items-center gap-2 text-small text-muted">
            <Repeat aria-hidden className="size-4 shrink-0" />
            {credit(stay.formatHostId)}
          </p>
        )}
        {stay.contentHouse && (
          <p data-content-house className="flex items-start gap-2 text-small text-muted">
            <Video aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <span className="font-semibold text-ink">{tModel("contentHouse")}</span> · {tModel("contentHouseNote")}
            </span>
          </p>
        )}
        {conflict && (
          <p data-house-conflict className="flex items-center gap-2 text-small text-muted">
            <TriangleAlert aria-hidden className="size-4 shrink-0 text-(--warn-text)" />
            {conflict}
          </p>
        )}
        <div className="mt-4">{archive ? <LivedHere count={crew.length} /> : <CrewList stay={stay} crew={crew} onMessageHost={onMessageHost} />}</div>
      </div>
    </div>
  );
}

/**
 * "About this House": the description, "Looking for …", what the crew is into (counted, never who) and the ages – one block
 * (CLAUDE.md "House-Detailseite neu").
 */
function AboutHouse({ stay, crew }: { stay: Stay; crew: User[] }) {
  const t = useTranslations("house.page.detail.about");
  const tCrew = useTranslations("crewProfile");
  const intoName = useIntoName();
  const why = stay.whyText.trim();
  const looking = stay.lookingForText.trim();
  const interests = crewInterests(crew, 5);
  if (!why && !looking && !stay.ageRange && interests.length === 0) return null;
  return (
    <section data-house-about aria-labelledby="house-about">
      <h2 id="house-about" className="text-subhead text-ink">
        {t("title")}
      </h2>
      {why && <p className="mt-3 whitespace-pre-line text-body-lg text-ink">{why}</p>}
      {looking && <p className="mt-4 text-body-lg text-ink">{t("lookingFor", { text: looking })}</p>}
      {interests.length > 0 && (
        <p data-house-into className="mt-4 text-body text-muted">
          {tCrew("tileInto")}: {interests.map(({ key, count }) => (count > 1 ? tCrew("times", { name: intoName(key), count }) : intoName(key))).join(" · ")}
        </p>
      )}
      {stay.ageRange && <p className="mt-2 text-body text-muted">{t("ages", { min: stay.ageRange.min, max: stay.ageRange.max })}</p>}
    </section>
  );
}

/** "Photo: <photographer> / <source>", both linked to the photo's page – Pixabay and Pexels ask for no more (credit welcome, link back). */
function PoolCredit({ src }: { src: string | undefined }) {
  const t = useTranslations("coverPicker");
  const credit = coverCreditOf(src);
  if (!credit) return null;
  const link = (chunks: ReactNode) => (
    <a href={credit.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
      {chunks}
    </a>
  );
  return <p data-cover-credit className="text-caption text-muted">{t.rich("poolCredit", { photographer: credit.photographer, source: credit.source, who: link, site: link })}</p>;
}



/**
 * "The crew · N of M" (CLAUDE.md "House-Seite – Kopfbereich und Crew-Liste"): a list, the host the first row (with "Host ✓" and the message
 * button – no separate host block). A row: avatar 40px, name, under it "role · from · rhythm" from the profile, the languages small; a tap opens
 * the person's card. As the viewer may see them (config/privacy.ts): a hidden person is a quiet row without name or details. No social links
 * here (only on the profile, as the person allows). Then the open spots as dashed rows, and what the crew is into (counted, never who).
 */
function CrewList({ stay, crew, onMessageHost }: { stay: Stay; crew: User[]; onMessageHost?: () => void }) {
  const t = useTranslations("house.page.detail.crewList");
  const tDetail = useTranslations("house.page.detail");
  const tLiving = useTranslations("profile.living");
  const format = useFormat();
  const store = useStore();
  const faceOf = useCrewFaceOf(stay);
  const [all, setAll] = useState(false);
  const host = crew.find((u) => u.id === stay.hostId);
  const people = [...(host ? [host] : []), ...crew.filter((u) => u.id !== stay.hostId)];
  const inCrew = crewInOf(store, stay);
  const free = Math.max(0, stay.spotsTotal - inCrew);
  // From 6 rows (people and open spots) 5 show, the rest behind "+N more" (CLAUDE.md "House-Detailseite neu").
  const rows = people.length + Math.min(free, 8);
  const shown = all || rows < 6 ? rows : 5;
  const openShown = Math.max(0, shown - people.length);
  return (
    <section data-house-crew aria-labelledby="house-crew" className="flex flex-col gap-3">
      <h2 id="house-crew" className="text-subhead text-ink">
        {t("title", { in: inCrew, total: stay.spotsTotal })}
      </h2>
      <ul className="flex flex-col gap-1">
        {people.slice(0, shown).map((u) => {
          const face = faceOf(u);
          const isHost = u.id === stay.hostId;
          if (face === "hidden" && !isHost)
            return (
              <li key={u.id} data-crew-row="hidden" className="flex items-center gap-3 py-2 pl-0">
                <span aria-hidden className="size-10 shrink-0 rounded-full bg-ink/14" />
                <span className="text-body text-muted">{t("member")}</span>
              </li>
            );
          const blurred = face === "blurred";
          const rhythm = personLivingOf(u).rhythm;
          const details = blurred ? [] : [u.proTitle?.trim() || null, u.country || null, rhythm ? tLiving(`rhythm.${rhythm}`) : null].filter((x): x is string => Boolean(x));
          const languages = blurred ? [] : u.languages.slice(0, 4).map(format.language);
          return (
            <li key={u.id} data-crew-row={isHost ? "host" : "member"} className="flex items-center gap-3 rounded-2xl py-2">
              {/* The whole row opens the profile pop-up: a list row's hover surface, a chevron on the right. */}
              <ProfileTrigger userId={u.id} label={blurred ? t("member") : firstName(u)} className="-mx-2 flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-2xl px-2 py-1 text-left transition-colors duration-150 hover:bg-ink/5 focus-visible:bg-ink/5">
                {/* The same photo as in the pop-up (lib/privacy.ts profilePhotoFor). */}
                <PersonPhoto src={profilePhotoFor(store, u, store.currentUserId)} alt="" name={u.name} size={40} className={cn("size-10 shrink-0", blurred && "blur-[3px]")} />
                <span className="flex min-w-0 flex-col">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-body font-semibold text-ink">{blurred ? t("member") : firstName(u)}</span>
                    {isHost && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-(--fill) px-2 py-0.5 text-caption font-semibold text-ink">
                        {t("host")}
                        {isVerified(u) && <BadgeCheck aria-label={t("verified")} className="size-3.5" />}
                      </span>
                    )}
                  </span>
                  {details.length > 0 && <span className="truncate text-small text-muted">{details.join(" · ")}</span>}
                  {languages.length > 0 && <span className="truncate text-caption text-muted">{languages.join(", ")}</span>}
                </span>
                <ChevronRight aria-hidden className="ml-auto size-4 shrink-0 text-muted" />
              </ProfileTrigger>
              {isHost && onMessageHost && (
                <button type="button" onClick={onMessageHost} aria-label={tDetail("messageHost", { name: firstName(u) })} data-preview-action className="grid size-10 shrink-0 place-items-center rounded-full bg-(--fill) text-ink transition-colors hover:bg-ink/12">
                  <MessageCircle aria-hidden className="size-5" />
                </button>
              )}
            </li>
          );
        })}
        {Array.from({ length: Math.min(free, 8, openShown) }, (_, i) => (
          <li key={`free-${i}`} data-crew-row="open" className="flex items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-line px-3 py-2">
            <span aria-hidden className="size-10 shrink-0 rounded-full border-[1.5px] border-dashed border-ink/25" />
            <span className="text-body text-muted">{t("openSpot")}</span>
          </li>
        ))}
      </ul>
      {rows >= 6 && (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="inline-flex w-fit items-center gap-1 text-small font-semibold text-muted transition-colors hover:text-ink">
          {all ? t("less") : t("more", { count: rows - 5 })}
          <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-150", all && "rotate-180")} />
        </button>
      )}
    </section>
  );
}

/** "House rules" (CLAUDE.md "House-Seite – Kopfbereich und Crew-Liste"): the host's rules as a short list – none, no section. */
function HouseRulesSection({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.detail");
  const rules = (stay.houseRules ?? []).map((r) => r.trim()).filter(Boolean);
  if (rules.length === 0) return null;
  return (
    <section data-house-rules aria-labelledby="house-rules">
      <h2 id="house-rules" className="text-subhead text-ink">
        {t("rulesTitle")}
      </h2>
      <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-body-lg text-ink">
        {rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </section>
  );
}

/**
 * "Rooms & costs" (CLAUDE.md "House-Detailseite neu"): the rooms with their prices, the viewer's share ("What's included" folded,
 * ui/ShareBreakdown) and what the host offers – only shared costs, courses as an outside link. "Free to ask" only while it's true:
 * never once you're in or have paid.
 */
function RoomsCostsSection({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.detail");
  const tCommon = useTranslations("common");
  const store = useStore();
  const hydrated = useHydrated();
  const me = hydrated ? store.currentUserId : null;
  const p = priceForMember(stay, me);
  const stage = memberStage(store, stay, me);
  const inside = me !== null && (me === stay.hostId || isCrewMember(store, stay, me));
  const freeToAsk = !inside && stage === null;
  // Rooms with their own prices: someone without a room sees the rooms, not a share of the average – the same price as card and capsule
  // (housePricePerPerson, CLAUDE.md "Preisaufteilung").
  const rooms = hasRoomTiers(stay);
  const split = externalShares(stay);
  const showShare = p.total > 0 && (!rooms || inside);
  return (
    <section data-house-costs aria-labelledby="house-costs" className="flex flex-col gap-4">
      <h2 id="house-costs" className="text-subhead text-ink">
        {t("costsTitle")}
      </h2>
      <HouseRooms stay={stay} nested />
      {showShare && <ShareBreakdown rentShare={p.rentShare} service={p.service} currency={stay.currency} inViewerCurrency />}
      {split && <p data-price-at-crew className="text-small text-muted">{tCommon("priceAtCrew", { count: split.spots })}</p>}
      {split && <p data-base-price-hint className="text-small text-muted">{tCommon("basePriceHint")}</p>}
      {p.total > 0 && freeToAsk && <p className="text-small text-muted">{t("payAfter")}</p>}
      <HostOffersCard stay={stay} nested />
    </section>
  );
}

/**
 * "The place" (CLAUDE.md "House-Seite – Kopfbereich und Crew-Liste"): a chosen Simpulo Place / own place with its own photos; an outside
 * listing never with its pictures – for the host, the crew and anyone who asked to join only "View listing ↗", for everyone else "Place:
 * <area> · link shared with members"; no place yet "Place not chosen yet – the crew picks it together".
 */
function PlaceSection({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.placeHero");
  const tDetail = useTranslations("house.page.detail");
  const tPlace = useTranslations("house.page.detail.placeLine");
  const store = useStore();
  const me = store.currentUserId;
  const hydrated = useHydrated();
  const place = store.places.find((p) => p.id === (stay.simpuloPlaceId ?? stay.placeId));
  const url = stay.listing?.url ?? stay.accommodationLink ?? stay.placeChoice?.url ?? null;
  // The listing link only once you're in (host, crew) – never photos or words from Airbnb/Booking (CLAUDE.md "Preisaufteilung" › C).
  const member = hydrated && canSeePlaceUrl(stay, me, store.joinRequests);
  const city = stay.location.city || stay.city;
  const area = stay.location.area ? `${stay.location.area}, ${city}` : city;
  const kind = accommodationOf(stay.accommodationType);
  const host = store.users.find((u) => u.id === stay.hostId);
  // The host's own photos of the place (photoInfo "own", never a listing preview).
  const own = url ? (stay.photos ?? []).filter((src) => (stay.photoInfo?.[src]?.source ?? "own") === "own" && !src.includes("/mock/users/")).slice(1, 9) : [];
  const rooms = place?.listing?.rooms ?? [];
  return (
    <section data-house-place aria-labelledby="house-place" className="flex flex-col gap-3">
      <h2 id="house-place" className="text-subhead text-ink">
        {tDetail("placeTitle")}
      </h2>
      {place ? (
        <>
          {place.photos.length > 0 && (
            <div data-place-hero="place" className="relative aspect-4/3 overflow-hidden rounded-(--card-radius)">
              <HousePhotos photos={place.photos} title={place.name} />
            </div>
          )}
          <p className="text-body-lg text-ink">{place.name}</p>
          <p className="text-body text-muted">{area}</p>
          {rooms.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-body font-semibold text-ink">{t("roomsTitle")}</h3>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(160px,100%),1fr))] gap-(--card-gap)">
                {rooms.map((r) => (
                  <li key={r.id} className="flex flex-col gap-1.5">
                    {r.photos?.[0] && <div className="relative aspect-4/3 overflow-hidden rounded-2xl bg-(--fill)"><Img src={r.photos[0]} alt="" fill sizes="200px" className="object-cover" unoptimized={r.photos[0].startsWith("blob:")} /></div>}
                    <span className="text-body text-ink">{r.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : url ? (
        <>
          <p className="text-body-lg text-ink">{t("externalFacts", { kind: kind ? kind.type.label.charAt(0).toUpperCase() + kind.type.label.slice(1) : tPlace("kindOpen"), spots: tPlace("spots", { count: stay.spotsTotal }), area })}</p>
          {own.length > 0 && (
            <div className="relative aspect-4/3 overflow-hidden rounded-(--card-radius)">
              <HousePhotos photos={own} title={stay.title} />
            </div>
          )}
          {own.length > 0 && host && <p className="text-small text-muted">{t("hostPhotos", { name: firstName(host) })}</p>}
          {member ? (
            <a href={url} target="_blank" rel="noreferrer" className={cn(buttonStyles("secondary", "sm"), "w-fit")}>
              {t("viewListing")}
            </a>
          ) : (
            <p className="text-small text-muted">{t("linkAfterJoin")}</p>
          )}
        </>
      ) : (
        <p className="text-body-lg text-ink">{t("notChosen")}</p>
      )}
    </section>
  );
}
