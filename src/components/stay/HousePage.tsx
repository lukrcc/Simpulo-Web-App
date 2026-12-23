"use client";

// The published House page – "Crew first" (CLAUDE.md "House-Detailseite: Crew first"): the fixed head row with the capsule; a calm head (the
// title, "area, city · dates · nights" on a soft gradient from the cover's colour); the crew row (stay/CrewRow.tsx) as the main block; under it
// one calm column (~720px): the host's quote and three rows (for you if · the place · house rules). "More houses like this" after it.
// Earlier (CLAUDE.md "House-Detailseite neu"), one layout for every width:
//   – a fixed head row: ‹ Back · the action capsule (sticky, the WHOLE capsule is the button – getHouseCta) · ♡ ⤴ ⋯;
//   – one centred container (~1200px) for the whole page: the hero – the cover 4:3 (sticky while the right side is longer) and the head
//     (theme · vibe, title, dates · nights · place, kind · rooms · amenities, "The crew · x of y" as a list with open spots);
//   – for the host a narrow "N requests to review" card under the hero;
//   – then two columns (CLAUDE.md "House-Detailseite – Inhalt in zwei Spalten"): left {Host} says · Who fits · The place · House rules ·
//     Earlier seasons · the photo credit, right the sticky cost card (stay/HouseBody.tsx); "More houses like this" after it.
// Phones: the capsule is a fixed bar at the bottom.
import { useHydrated } from "@/lib/useHydrated";
import { cardCoverOf, COVER_PHOTO_POOLS, coverCreditOf } from "@/lib/covers/getHouseCover";
import { ChevronLeft, ChevronRight, House as HouseIcon, Info, Lock, Search, Share, Repeat, TriangleAlert, Video } from "lucide-react";
import { SimpuloO } from "@/components/ui/SuggestedTab";
import { PlatformIcon } from "@/components/ui/PlatformIcon";
import { getPlatform } from "@/lib/platforms";
import { cardPlaceSourceOf, placeStatusOf } from "@/lib/placeStatus";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { MenuLayer } from "@/components/ui/MenuLayer";
import { CountBadge } from "@/components/ui/CountBadge";
import { getHouseCta, type HouseCta } from "@/lib/houseCta";
import { hostManageHref } from "@/lib/houseTasks";
import { memberStage } from "@/lib/joinFlow";
import { buttonStyles } from "@/components/ui/ActionButton";
import { useViewerPrice, useViewerPriceParts } from "@/components/ui/PriceLine";
import { SaveButton } from "@/components/ui/SaveButton";
import { CrewMixIcon } from "@/components/ui/CrewMixIcon";
import { MAX_OPEN_REQUESTS } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { joinModeOf, lifestyleOf } from "@/lib/houseModel";
import { useHouseOrigin } from "@/lib/houseOrigin";
import { crewThreadId } from "@/lib/links";
import { stayAccentOf } from "@/lib/stageTint";
import { crewInOf, getCrew, isCrewMember, isInvitedTo, openRequestCount, useStore } from "@/lib/store";
import { crewMixOf, getOpenSpotsFor, spotsBySide } from "@/lib/crewMix";
import type { Stay, User } from "@/lib/types";
import { cn, firstName, housePhotos, openSpots, stayNights } from "@/lib/utils";
import { LivedHere } from "./HouseDesktop";
import { EarlierSeasons } from "./EarlierSeasons";
import { HostQuote, HouseDetailRows } from "./HouseBody";
import { CrewRow, type JoinOpts } from "./CrewRow";
import { useToast } from "@/components/ui/Toast";
import { JoinSheet } from "./JoinSheet";
import { checkoutHref } from "@/lib/checkout";
import { useFormatCredit } from "@/components/formats/useFormatCredit";
import { ManageRequestDialog, type RequestPanelSend } from "./RequestPanel";
import { ProfileOriginProvider, type ProfileOrigin } from "@/components/profile/ProfileModal";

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

export function HousePage({ archive = false, stay, host, crew, cta, onRequest, onOpenRequest, onSendRequest, onPay, onNotify, canRequest = false, onShare, moreMenu, conflict, notice, note, personal, extras, after }: HousePageProps) {
  const store = useStore();
  const router = useRouter();
  const hydrated = useHydrated();
  const [joining, setJoining] = useState(false);
  const [friendSlot, setFriendSlot] = useState(false);
  const showToast = useToast();
  const tJoin = useTranslations("house.page.joinSheet");
  const tCtaPage = useTranslations("house.page.detail.cta");
  const me = hydrated ? store.currentUserId : null;
  const mode = joinModeOf(stay);
  const tooMany = me !== null && mode !== "open" && openRequestCount(store.joinRequests, me) >= MAX_OPEN_REQUESTS;
  const canJoin = canRequest && Boolean(onRequest || onOpenRequest) && !tooMany;
  const left = Math.max(0, Math.min(openSpots(stay), stay.spotsTotal - crewInOf(store, stay)));
  // The crew mix (lib/crewMix): free spots, but none for this person – the open card says why instead of opening the sheet.
  const noSpotForMe = me !== null && stay.hostId !== me && left > 0 && !isCrewMember(store, stay, me) && getOpenSpotsFor(stay, store.users.find((u) => u.id === me)?.gender, getCrew(store, stay).map((u) => u.gender)) === 0;
  // ONE join sheet for the page (CLAUDE.md "House-Seite: Join als Gruppe"): the capsule's button, the crew row's open card and each of its empty
  // circles (with one friend slot) open it, through the same gates (sign-in, quick intro, ID check). One instance here – the capsule itself
  // renders twice (head row, phone bar). Where joining isn't possible, a click says why instead of doing nothing.
  const openJoin = useCallback(
    (opts?: JoinOpts) => {
      if (noSpotForMe) return showToast(tCtaPage("noSpotHint"));
      if (!canJoin) {
        if (tooMany) return showToast(tCtaPage("tooManyLong", { count: MAX_OPEN_REQUESTS }));
        return showToast(stay.acceptingRequests === false ? tJoin("closed") : tJoin("notNow"));
      }
      setFriendSlot(Boolean(opts?.friendSlot));
      if (onOpenRequest && onSendRequest) return onOpenRequest(() => setJoining(true));
      onRequest?.();
    },
    [noSpotForMe, canJoin, tooMany, showToast, tCtaPage, tJoin, stay.acceptingRequests, onOpenRequest, onSendRequest, onRequest],
  );
  // A card opened on this page knows its House (CLAUDE.md "Profil-Popup: Aktionen nach Kontext"): "Request to join" opens this sheet.
  const profileOrigin = useMemo<ProfileOrigin>(() => ({ context: { kind: "house", stayId: stay.id }, onJoin: () => openJoin() }), [stay.id, openJoin]);
  const capsule = archive ? null : <ActionCapsule stay={stay} cta={cta} canRequest={canRequest} onJoin={canRequest && (onRequest || onOpenRequest) ? () => openJoin() : undefined} onPay={onPay} onNotify={onNotify} />;
  return (
    <ProfileOriginProvider origin={profileOrigin}>
    <div data-house-page className="relative flex flex-col">
      <HouseHeadBar stay={stay} capsule={capsule} onShare={onShare} moreMenu={moreMenu} />
      {/* Phones: the head row is fixed over the page (the mobile header steps aside) – this keeps its room; from 744px main keeps it (--header-h). */}
      <div aria-hidden className="h-[calc(var(--band-h)+72px)] md:hidden" />
      <HouseHead stay={stay} conflict={conflict} />
      <div className={cn(HOUSE_WIDTH, "flex flex-col gap-(--section-gap) pt-2 md:pt-4")}>
        {stay.forming && <FormingBanner stay={stay} />}
        {/* The crew first (CLAUDE.md "House-Detailseite: Crew first"): a full-bleed row like Explore's, the host the first card. */}
        {archive ? <LivedHere count={crew.length} /> : <CrewRow stay={stay} crew={crew} onJoin={openJoin} />}
        {!archive && <HostRequestsCard stay={stay} />}
        <div data-house-sections className="flex w-full max-w-[720px] min-w-0 flex-col gap-10">
          {(notice || note || personal) && (
            <div data-house-notes className="flex flex-col gap-3 text-body text-muted">
              {notice && <p>{notice}</p>}
              {note && <p>{note}</p>}
              {personal}
            </div>
          )}
          <HostQuote stay={stay} host={host} />
          <HouseDetailRows stay={stay} />
          {extras}
          <EarlierSeasons stay={stay} />
          {/* The pool picture's credit (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools"): small at the foot, never on cards. */}
          {COVER_PHOTO_POOLS && <PoolCredit src={housePhotos(stay, host ?? undefined)[0]} />}
        </div>
        {after}
      </div>
      {joining && onSendRequest && (
        <JoinSheet
          stay={stay}
          left={left}
          friendSlot={friendSlot}
          open={mode === "open"}
          conflict={conflict}
          onSend={onSendRequest}
          onJoinPay={() => {
            // "Join & pay": in right away, then the move-in sheet (CLAUDE.md "Move-in-Blatt").
            store.joinOpenHouse(stay.id);
            router.push(checkoutHref(stay));
          }}
          onClose={() => setJoining(false)}
        />
      )}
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
    </ProfileOriginProvider>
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
function ActionCapsule({ stay, cta, canRequest, onJoin, onPay, onNotify }: { stay: Stay; cta: ReactNode; canRequest: boolean; /** Opens the page's join sheet (after sign-in, quick intro and ID check) */ onJoin?: () => void; onPay?: () => void; onNotify?: () => void }) {
  const t = useTranslations("house.page.detail");
  const tCta = useTranslations("house.page.detail.cta");
  const tCommon = useTranslations("common");
  const store = useStore();
  const router = useRouter();
  const hydrated = useHydrated();
  const format = useFormat();
  const price = useViewerPrice(stay);
  const [reqMenu, setReqMenu] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [manage, setManage] = useState(false);
  const capsuleRef = useRef<HTMLButtonElement>(null);
  const reqPanel = useRef<HTMLDivElement>(null);
  const tWithdraw = useTranslations("withdraw");
  const tRow = useTranslations("house.page.detail.crewRow");
  const showToast = useToast();
  const [infoOpen, setInfoOpen] = useState(false);
  const infoRef = useRef<HTMLButtonElement>(null);
  const infoPanel = useRef<HTMLDivElement>(null);
  const parts = useViewerPriceParts(stay);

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
  // At most MAX_OPEN_REQUESTS open requests per person (CLAUDE.md "House-Detailseite: Crew first") – above it a hint instead of the button.
  const tooMany = me !== null && !asked && !isHost && openRequestCount(store.joinRequests, me) >= MAX_OPEN_REQUESTS;
  const action: HouseCta = getHouseCta({
    isHost,
    isIn,
    asked,
    paymentDue: stage === "payment_due" && Boolean(onPay),
    spotsLeft: left,
    joinMode: mode,
    invited: me !== null && isInvitedTo(store, stay.id),
    canRequest: canRequest && Boolean(onJoin) && !(tooMany && mode !== "open"),
    openRequests,
    noSpotForMe: !isHost && !isIn && !asked && left > 0 && me !== null && getOpenSpotsFor(stay, store.users.find((u) => u.id === me)?.gender, getCrew(store, stay).map((u) => u.gender)) === 0,
  });

  // Request or join: the page's ONE join sheet (CLAUDE.md "House-Seite: offene Plätze + Join-Sheet") – the same as the crew row's open card.
  const startRequest = () => onJoin?.();
  const run = () => {
    switch (action.kind) {
      case "request":
      case "join":
        return startRequest();
      case "requested":
        setConfirmWithdraw(false);
        return setReqMenu((o) => !o);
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
  else if (tooMany && mode !== "open" && action.kind !== "chat" && action.kind !== "pay" && action.kind !== "notify")
    capsule = (
      <div data-house-capsule="tooMany" role="region" aria-label={tCta("region")} className={shell}>
        {info}
        <span className="flex min-w-0 items-center gap-1.5 pr-4 text-small text-muted">
          <span className="truncate" data-tooltip-info={tCta("tooManyLong", { count: MAX_OPEN_REQUESTS })}>
            {tCta("tooMany", { count: MAX_OPEN_REQUESTS })}
          </span>
        </span>
      </div>
    );
  else if (action.kind === "noSpot")
    capsule = (
      <div data-house-capsule="noSpot" role="region" aria-label={tCta("region")} className={shell}>
        {info}
        <span aria-disabled className={cn(pill, buttonStyles("secondary", "sm"), "pointer-events-none opacity-60")}>
          {label}
        </span>
        <span className="flex shrink-0 items-center gap-1 pr-2 text-small text-muted" data-tooltip-info={tCta("noSpotHint")}>
          <SaveButton stay={stay} variant="surface" />
        </span>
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
      <button ref={capsuleRef} type="button" onClick={run} aria-expanded={action.kind === "requested" ? reqMenu : undefined} data-house-capsule={action.kind} data-preview-action aria-haspopup={action.kind === "request" ? "dialog" : action.kind === "requested" ? "menu" : undefined} className={cn(shell, "float-press group cursor-pointer text-left")}>
        {info}
        <span className={cn(pill, strong ? buttonStyles("brand", "sm") : buttonStyles("secondary", "sm"), "pointer-events-none")}>
          {label}
          {action.badge ? <CountBadge count={action.badge} inline label={tCta("badge", { count: action.badge })} className="ml-2" /> : null}
        </span>
      </button>
    );
  }

  const hostUser = store.users.find((u) => u.id === stay.hostId);
  const steps = mode === "open" ? [t("steps.join"), t("steps.pay"), t("steps.moveIn")] : [t("steps.request"), t("steps.yes"), t("steps.pay"), t("steps.moveIn")];
  // Outside the popover closes it (the sheet on phones closes itself).
  useEffect(() => {
    if (!infoOpen) return;
    const off = (e: PointerEvent) => {
      const at = e.target as Node;
      if (infoPanel.current?.contains(at) || infoRef.current?.contains(at)) return;
      setInfoOpen(false);
    };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [infoOpen]);
  return (
    <>
      <div className="flex min-w-0 items-center gap-2">
        {capsule}
        {/* ⓘ beside the button (CLAUDE.md "House-Detailseite: Crew first"): the price explained, what's included, the steps. */}
        <button ref={infoRef} type="button" onClick={() => setInfoOpen((o) => !o)} aria-expanded={infoOpen} aria-haspopup="dialog" aria-label={t("info.label")} data-no-tooltip className="material float-press grid size-11 shrink-0 place-items-center rounded-full text-ink md:size-(--float-top-h)">
          <Info aria-hidden className="size-[18px]" />
        </button>
      </div>
      <MenuLayer open={infoOpen} onClose={() => setInfoOpen(false)} anchor={infoRef} panelRef={infoPanel} width={340} label={t("info.label")} tone="light" panelClassName="glass-panel w-[340px] rounded-3xl p-5 shadow-(--panel-solid-shadow)">
        {/* One all-in price (CLAUDE.md "Preis all-in, Aufschlüsselung nur beim Bezahlen"): the capsule's number – no rent/service lines, no %. */}
        <div data-price-info className="flex flex-col gap-4 text-ink">
          <div className="flex flex-col gap-1">
            <p className="text-body font-semibold tabular-nums">
              {price.label} {tCommon("pp")}
            </p>
            <p className="text-small text-muted">
              {t("info.atCrew", { count: stay.spotsTotal })}
              {parts?.cap ? ` · ${t("info.max", { price: parts.cap })}` : ""}
            </p>
          </div>
          {freeToAsk && mode !== "open" && <p data-free-to-ask className="text-small font-semibold">{t("payAfter")}</p>}
          <ol className="flex flex-col gap-2">
            {steps.map((step, i) => (
              <li key={step} className="flex items-center gap-3 text-small">
                <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-(--fill) font-semibold tabular-nums">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </MenuLayer>
      {manage && mine && <ManageRequestDialog stay={stay} request={mine} onClose={() => setManage(false)} />}
      {/* "Requested" (CLAUDE.md "Offene-Plätze-Karte"): a small menu – bring a friend into the same request, or withdraw it (confirmed once). */}
      <MenuLayer open={reqMenu} onClose={() => setReqMenu(false)} anchor={capsuleRef} panelRef={reqPanel} width={280} label={tCta("requestedTitle")} tone="light" panelClassName="glass-panel w-[280px] rounded-[20px] p-2 shadow-(--panel-solid-shadow)">
        <div data-request-menu role="menu" className="flex flex-col">
          {confirmWithdraw ? (
            <div className="flex flex-col gap-3 p-3">
              <p className="text-body font-semibold text-ink">{tWithdraw(mine?.status === "pending" ? "title" : "waitlistTitle")}</p>
              <p className="text-small text-muted">{tWithdraw("text")}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmWithdraw(false)} className={buttonStyles("secondary", "sm")}>
                  {tWithdraw("keep")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    store.withdrawRequest(stay.id);
                    setReqMenu(false);
                    showToast(tWithdraw("toast"));
                  }}
                  className={buttonStyles("primary", "sm")}
                >
                  {tWithdraw("confirm")}
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="px-3 pb-1 pt-2 text-small text-muted">{tCta("requestedText", { host: hostUser ? firstName(hostUser) : "" })}</p>
              {mine?.status === "pending" && (
                <button type="button" role="menuitem" onClick={() => { setReqMenu(false); setManage(true); }} className="flex min-h-11 items-center rounded-xl px-3 text-left text-body text-ink transition-colors hover:bg-ink/5">
                  {tRow("bringFriend")}
                </button>
              )}
              <button type="button" role="menuitem" onClick={() => setConfirmWithdraw(true)} className="flex min-h-11 items-center rounded-xl px-3 text-left text-body text-ink transition-colors hover:bg-ink/5">
                {tWithdraw(mine?.status === "pending" ? "action" : "waitlistAction")}
              </button>
            </>
          )}
        </div>
      </MenuLayer>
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
 * The head (CLAUDE.md "House-Detailseite: Crew first"): no picture block and no fact tiles – the title large, one line "area, city · dates ·
 * nights", the tags and notes small. Behind it, full-bleed, a soft gradient from the cover's dominant colour (stay.accentColor, else the
 * picture's measured accent), strongly desaturated and fading into the page – light and dark the same mix over --bg.
 */
function HouseHead({ stay, conflict }: { stay: Stay; conflict?: ReactNode }) {
  const tModel = useTranslations("house.model");
  const credit = useFormatCredit();
  const format = useFormat();
  const city = stay.location.city || stay.city || stay.region.split(",")[0];
  const place = stay.location.area ? `${stay.location.area}, ${city}` : city;
  const nights = stayNights(stay);
  const line = [place, format.stayDates(stay), !stay.datesOpen && nights > 0 ? format.nights(nights) : null].filter(Boolean).join(" · ");
  const accent = stayAccentOf(stay, cardCoverOf(stay)?.src);
  const tint = accent ? `color-mix(in oklab, color-mix(in oklab, ${accent} 45%, gray) 22%, var(--bg))` : "var(--bg)";
  const tags = [stay.customVibe?.trim() || format.vibe(stay.vibe), tModel(`lifestyles.${lifestyleOf(stay)}.name`)];
  return (
    <div data-house-head className="relative">
      <div aria-hidden data-house-head-tint style={{ backgroundImage: `linear-gradient(to bottom, ${tint}, var(--bg))` }} className="pointer-events-none absolute inset-x-[calc(50%-50vw)] -top-[calc(var(--header-h)+120px)] bottom-[-120px] -z-10" />
      <div className={cn(HOUSE_WIDTH, "flex flex-col gap-3 pb-2 pt-6 md:pt-10")}>
        <ul aria-label={tModel("tagsLabel")} className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li key={tag} className="panel-cap cursor-default">
              {tag}
            </li>
          ))}
        </ul>
        <h1 id="house-title" className="max-w-[24ch] pb-[0.1em] text-display text-ink [text-wrap:balance]">
          {stay.title}
        </h1>
        <p data-house-line className="text-body-lg text-muted">{line}</p>
        <PlaceStatusLine stay={stay} />
        <PropertiesLine stay={stay} />
        {stay.formatHostId && (
          <p data-format-credit className="flex items-center gap-2 text-small text-muted">
            <Repeat aria-hidden className="size-4 shrink-0" />
            {credit(stay.formatHostId)}
          </p>
        )}
        {conflict && (
          <p data-house-conflict className="flex items-center gap-2 text-small text-muted">
            <TriangleAlert aria-hidden className="size-4 shrink-0 text-(--warn-text)" />
            {conflict}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * The place under the title line (CLAUDE.md "House-Seite – Unterkunft und Eigenschaften"), from cardPlaceSourceOf: an outside listing – the
 * link's favicon (16px, through our server's /api/favicon, a house icon if it fails) + "Place set · Airbnb" (the site's name from the domain
 * only, the page is never fetched); an own place without a link – the house icon + "Place set"; a Simpulo Place – the orange "o" + "Simpulo
 * Place"; none – a magnifier + "Still looking for a place".
 */
function PlaceStatusLine({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.placeStatus");
  const source = cardPlaceSourceOf(stay);
  const url = stay.listing?.url ?? stay.accommodationLink;
  // The platform from the link's domain (lib/platforms): its local icon, else the favicon service, else the house icon.
  const platform = getPlatform(url);
  const booked = placeStatusOf(stay) === "booked";
  const icon = "size-4 shrink-0";
  const house = <HouseIcon aria-hidden className={icon} strokeWidth={1.75} />;
  return (
    <p data-place-status={source ?? "none"} className="flex items-center gap-2 text-small text-muted">
      {source === "simpulo" ? (
        <>
          <SimpuloO size={16} className={cn(icon, "text-signal")} />
          <span className="font-semibold text-ink">{t("simpulo")}</span>
        </>
      ) : source === "external" ? (
        <>
          {url ? <PlatformIcon url={url} size={16} /> : house}
          <span>
            <span className="font-semibold text-ink">{booked ? t("booked") : t("set")}</span>
            {platform && <> · {platform.name}</>}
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
function PropertiesLine({ stay }: { stay: Stay }) {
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
