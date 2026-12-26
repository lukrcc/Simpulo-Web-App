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
import { COVER_PHOTO_POOLS, coverCreditOf } from "@/lib/covers/getHouseCover";
import { ChevronLeft, ChevronDown, Info, Lock, MessageCircle, Share } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { MenuLayer } from "@/components/ui/MenuLayer";
import { CountBadge } from "@/components/ui/CountBadge";
import { getHouseCta, type HouseCta } from "@/lib/houseCta";
import { memberStage } from "@/lib/joinFlow";
import { buttonStyles } from "@/components/ui/ActionButton";
import { useViewerPrice, useViewerPriceParts } from "@/components/ui/PriceLine";
import { SaveButton } from "@/components/ui/SaveButton";
import { MAX_OPEN_REQUESTS } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { joinModeOf } from "@/lib/houseModel";
import { useHouseOrigin } from "@/lib/houseOrigin";
import { crewThreadId } from "@/lib/links";
import { crewInOf, getCrew, isCrewMember, isInvitedTo, openRequestCount, useStore } from "@/lib/store";
import { getOpenSpotsFor } from "@/lib/crewMix";
import type { Stay, User } from "@/lib/types";
import { cn, firstName, housePhotos, openSpots } from "@/lib/utils";
import { LivedHere } from "./HouseDesktop";
import { EarlierSeasons } from "./EarlierSeasons";
import { HostQuote, HouseDetailsLeft, HouseFactsPanel } from "./HouseBody";
import { CrewRow, type JoinOpts } from "./CrewRow";
import { useToast } from "@/components/ui/Toast";
import { JoinSheet } from "./JoinSheet";
import { ManageRequestDialog, type RequestPanelSend } from "./RequestPanel";
import { ProfileOriginProvider, type ProfileOrigin } from "@/components/profile/ProfileModal";
import { getViewerState, type ViewerState } from "@/lib/viewerState";
import { houseStateOf } from "@/lib/housePhase";
import { HouseRoleSections } from "./HouseHub";
import { CrewVotes } from "./CrewVotes";
import { PaySheet } from "./PaySheet";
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

/** The page's ONE width (CLAUDE.md "House-Seite: linksbündig, Fakten-Panel, Extras"): Explore's box – its left edge is the edge of
 *  Explore's headings (--page-margin, at most --explore-max wide); the content in it is left-aligned, never centred. */
const HOUSE_WIDTH = "mx-auto w-[min(calc(100%-2*var(--page-margin)),var(--explore-max))]";

/** Who looks at this House (lib/viewerState.ts) – the browser's: the server and the first render see a visitor (CLAUDE.md "Hydration"). */
function useViewerState(stay: Stay): ViewerState {
  const store = useStore();
  const hydrated = useHydrated();
  const me = hydrated ? store.currentUserId : null;
  return getViewerState(stay, me, store, me !== null && me !== stay.hostId && isCrewMember(store, stay, me));
}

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
  const viewer = useViewerState(stay);
  const crewSide = viewer === "member" || viewer === "host";
  // Paying (CLAUDE.md "Hausseite je Nutzerstatus"): the centred pay sheet is the ONE window this page opens.
  const [paying, setPaying] = useState(false);
  // Anchors (CLAUDE.md "Manage-Seite entfernt"): links land on #house-requests, #house-crew, #house-costs, #house-plan, #house-rules,
  // #house-dates – the crew's sections only exist after the mount, so the page scrolls there itself once they're drawn.
  useEffect(() => {
    if (!crewSide) return;
    const go = () => {
      const id = window.location.hash.slice(1);
      if (id.startsWith("house-")) document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const frame = requestAnimationFrame(go);
    window.addEventListener("hashchange", go);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", go);
    };
  }, [crewSide]);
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
  const capsule = archive ? null : <ActionCapsule stay={stay} viewer={viewer} cta={cta} canRequest={canRequest} onJoin={canRequest && (onRequest || onOpenRequest) ? () => openJoin() : undefined} onPay={() => (crewSide ? setPaying(true) : onPay?.())} onNotify={onNotify} />;
  return (
    <ProfileOriginProvider origin={profileOrigin}>
    {/* No colour from the cover any more (CLAUDE.md "Hausseite je Nutzerstatus"): the page's ground, black text and buttons. */}
    <div data-house-page data-viewer={viewer} className="relative flex flex-col">
      <HouseHeadBar stay={stay} capsule={capsule} onShare={onShare} moreMenu={moreMenu} />
      {/* Phones: the head row is fixed over the page (the mobile header steps aside) – this keeps its room; from 744px main keeps it (--header-h). */}
      <div aria-hidden className="h-[calc(var(--band-h)+72px)] md:hidden" />
      <HouseHead stay={stay} />
      {/* ~20px from the title to the crew row – the crew stays fully in view at 1280×800. */}
      <div className={cn(HOUSE_WIDTH, "flex flex-col gap-(--section-gap) pt-5")}>
        {stay.forming && <FormingBanner stay={stay} />}
        {/* The crew first (CLAUDE.md "House-Detailseite: Crew first"): a full-bleed row like Explore's, the host the first card. */}
        {archive ? <LivedHere count={crew.length} /> : <CrewRow stay={stay} crew={crew} onJoin={openJoin} />}
        {/* The crew's page (CLAUDE.md "Hausseite je Nutzerstatus"): a member or the host sees the phase, Plan, Costs, Rules and the dates –
            the host the requests first; the public details fold away at the bottom. A visitor (and who asked) sees the details as before. */}
        {crewSide && !archive && (
          <>
            {stay.accommodationVote && !stay.accommodationVote.closedAt && !stay.accommodationVote.decidedOptionId && (
              <div id="house-vote" className="max-w-[760px] scroll-mt-[calc(var(--header-total)+96px)] empty:hidden">
                <CrewVotes stay={stay} />
              </div>
            )}
            <HouseRoleSections stay={stay} role={viewer === "host" ? "host" : "member"} />
          </>
        )}
        <HouseDetailsFold folded={crewSide && !archive}>
        {/* Two columns from 1024px (CLAUDE.md "House-Seite: linksbündig, Fakten-Panel, Extras"): left the quote and the details, right the
            facts panel (not sticky – it stands level with the first detail block). Under 1024px one column – the panel right after the quote. */}
        <div data-house-sections className="flex w-full min-w-0 flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(340px,440px)] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-0">
          {/* Empty (no quote, no notes) it collapses, so the panel starts level with the first detail block on the left. */}
          <div className="flex min-w-0 flex-col gap-10 empty:hidden lg:col-start-1 lg:row-start-1 lg:pb-10">
            {(notice || note || personal) && (
              <div data-house-notes className="flex flex-col gap-3 text-body text-muted">
                {notice && <p>{notice}</p>}
                {note && <p>{note}</p>}
                {personal}
              </div>
            )}
            <HostQuote stay={stay} host={host} />
          </div>
          <HouseFactsPanel stay={stay} className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start" />
          <div className="flex min-w-0 flex-col gap-10 lg:col-start-1 lg:row-start-2">
            <HouseDetailsLeft stay={stay} />
            {!crewSide && extras}
            <EarlierSeasons stay={stay} />
            {/* The pool picture's credit (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools"): small at the foot, never on cards. */}
            {COVER_PHOTO_POOLS && <PoolCredit src={housePhotos(stay, host ?? undefined)[0]} />}
          </div>
        </div>
        </HouseDetailsFold>
        {after}
      </div>
      {crewSide && <PaySheet stay={stay} open={paying} onClose={() => setPaying(false)} />}
      {joining && onSendRequest && (
        <JoinSheet
          stay={stay}
          left={left}
          friendSlot={friendSlot}
          open={mode === "open"}
          conflict={conflict}
          onSend={onSendRequest}
          onJoin={() => {
            // Instant join (CLAUDE.md "Beitreten und Bezahlen getrennt"): a member right away – no payment – then the House area.
            store.joinOpenHouse(stay.id);
            router.push(`/houses/${stay.id}`);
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
        "fixed inset-x-0 top-0 z-40 bg-[color-mix(in_srgb,var(--bg)_90%,transparent)] pb-3 pt-[calc(var(--band-h)+12px)] backdrop-blur-md transition-[border-color] duration-150 md:pb-4",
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

/** The capsule's shell: black with light text (--action-bg / --action-text), one height with the head row. */
const CAPSULE_SHELL = "flex h-12 max-w-full items-center gap-3 rounded-full bg-(--action-bg) p-1 text-(--action-text) shadow-(--material-shadow) md:h-(--float-top-h)";

/**
 * The capsule of who asked, a member and the host (CLAUDE.md "Hausseite je Nutzerstatus") – always exactly ONE next step:
 * requested "Requested · waiting for {host}" + "Withdraw" · member, from the House's phase (lib/housePhase.ts): "Your step: pay €990 →"
 * (the pay sheet), "Vote on the place →", "All set · moving in in X days", else what the crew waits for · the host: "3 requests ↓" (to the
 * requests), else like a member. Members and the host also get the chat as a round button in the capsule.
 */
function CrewCapsule({ stay, viewer, info, onPay, onWithdraw, withdrawRef }: { stay: Stay; viewer: Exclude<ViewerState, "visitor">; info: ReactNode; onPay?: () => void; onWithdraw: () => void; withdrawRef: React.RefObject<HTMLButtonElement | null> }) {
  const t = useTranslations("house.page.detail.viewer");
  const tStatus = useTranslations("houseHub.status");
  const store = useStore();
  const now = useNow();
  const host = store.users.find((u) => u.id === stay.hostId);
  const hostName = host ? firstName(host) : "";
  const crewIn = crewInOf(store, stay);
  const state = houseStateOf(stay, store.payments, crewIn, store.currentUserId);
  const requests = store.joinRequests.filter((r) => r.stayId === stay.id && (r.status === "pending" || r.status === "waitlist_requested")).length;
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const daysTo = today ? Math.round((Date.parse(`${stay.startDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000) : null;
  const vote = stay.accommodationVote && !stay.accommodationVote.closedAt && !stay.accommodationVote.decidedOptionId;
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const money = (amount: number) => {
    try {
      return new Intl.NumberFormat("en", { style: "currency", currency: stay.currency, maximumFractionDigits: 0 }).format(amount);
    } catch {
      return `${amount} ${stay.currency}`;
    }
  };

  if (viewer === "requested")
    return (
      <div data-house-capsule="requested" className={CAPSULE_SHELL}>
        {info}
        <span aria-hidden className="text-small text-(--action-text)/60">·</span>
        <span className="min-w-0 truncate text-small font-medium">{t("waiting", { host: hostName })}</span>
        <button ref={withdrawRef} type="button" onClick={onWithdraw} aria-haspopup="menu" className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-small font-semibold underline-offset-4 hover:underline">
          {t("withdraw")}
        </button>
      </div>
    );

  // The ONE step (an arrow when it does something): pay → the pay sheet, the vote, the host's requests; else a quiet line.
  const step: { text: string; run?: () => void; down?: boolean } =
    viewer === "host" && requests > 0 ? { text: t("requests", { count: requests }), run: () => scrollTo("house-requests"), down: true }
    : state.payOpen && state.amount !== null ? { text: t("pay", { amount: money(state.amount) }), run: onPay }
    : state.phase === "place" && vote ? { text: t("vote"), run: () => scrollTo("house-vote") }
    : state.phase === "movein" ? { text: daysTo !== null && daysTo > 0 ? t("allSetIn", { count: daysTo }) : t("allSet") }
    : state.phase === "crew" ? { text: tStatus("waitCrew", { count: Math.max(0, stay.spotsTotal - crewIn) }) }
    : state.phase === "place" ? { text: viewer === "host" ? tStatus("hostPlace") : tStatus("waitPlace", { name: hostName }) }
    : state.phase === "costs" ? { text: viewer === "host" ? tStatus("hostCosts") : tStatus("waitCosts", { name: hostName }) }
    : { text: tStatus("waitPay", { count: Math.max(0, state.count - state.paid) }) };
  const body = (
    <>
      {info}
      <span aria-hidden className="text-small text-(--action-text)/60">·</span>
      <span data-capsule-action className={cn("inline-flex min-w-0 items-center gap-1 whitespace-nowrap text-small", step.run ? "font-semibold" : "font-medium text-(--action-text)/80")}>
        <span className="truncate">{step.text}</span>
        {step.run && <span aria-hidden className="text-signal">{step.down ? "↓" : "→"}</span>}
      </span>
    </>
  );
  return (
    <div data-house-capsule={viewer} className={cn(CAPSULE_SHELL, "pr-1")}>
      {step.run ? (
        <button type="button" onClick={step.run} className="flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-full pr-2 text-left transition-colors hover:bg-(--action-hover)">
          {body}
        </button>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-3 pr-2">{body}</span>
      )}
      {/* The House chat, one tap (members and the host). */}
      <Link href={`/messages/${crewThreadId(stay.id)}`} aria-label={t("chat")} className="grid size-10 shrink-0 place-items-center rounded-full bg-(--action-text)/12 transition-colors hover:bg-(--action-text)/20">
        <MessageCircle aria-hidden className="size-[18px]" />
      </Link>
    </div>
  );
}

/**
 * The action capsule (CLAUDE.md "House-Detailseite neu"): "€X pp · N spots left · date | Action" – the WHOLE capsule is one button, its
 * action from getHouseCta: Request to join / Join · Requested (a tap shows the request – details, cancel) · Pay your share · Open chat ·
 * Manage House (+ a badge of open requests) · Notify me (full). Invite only: the same line, no button. Every other state (an invite, a
 * waitlist offer, an example …): the line and StayDetail's own action.
 */
function ActionCapsule({ stay, viewer, cta, canRequest, onJoin, onPay, onNotify }: { stay: Stay; viewer: ViewerState; cta: ReactNode; canRequest: boolean; /** Opens the page's join sheet (after sign-in, quick intro and ID check) */ onJoin?: () => void; onPay?: () => void; onNotify?: () => void }) {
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
  const capsuleRef = useRef<HTMLButtonElement | null>(null);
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
    // A member's or the host's capsule is CrewCapsule (CLAUDE.md "Hausseite je Nutzerstatus") – this one is a visitor's.
    paymentDue: false,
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
        return document.getElementById("house-requests")?.scrollIntoView({ behavior: "smooth", block: "start" });
      case "notify":
        return onNotify?.();
    }
  };

  // "Free to ask" only while it's true: never once you're in or have paid (CLAUDE.md "House-Detailseite neu").
  const freeToAsk = !isHost && !isIn && stage === null;
  const priceInfo = [t("priceLine", { price: price.amount ?? price.label, est: price.estimated ? "yes" : "no" }), t("includesFee"), ...(price.cap ? [t("max", { price: price.cap })] : []), ...(price.atCrew ? [tCommon("priceAtCrew", { count: price.atCrew })] : []), ...(freeToAsk ? [t("payAfter")] : [])].join(" · ");
  const label = action.kind === "other" ? null : tCta(action.kind);
  const info = (
    <span className="flex min-w-0 items-center gap-2 pl-3 text-small text-(--action-text)/70 md:pl-4">
      {/* "≈ €990 pp · 3 free · 1 Feb – 3 Mar" (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten"): "≈" for an estimate or a
          conversion, no "est.", no "at 5 of 5" – that's in the ⓘ. */}
      <span className="whitespace-nowrap" data-tooltip-info={priceInfo}>
        <span className="text-body font-semibold tabular-nums text-(--action-text)">{price.amount && price.estimated && !price.amount.startsWith("≈") ? `≈ ${price.amount}` : (price.amount ?? price.label)}</span>
        {price.amount && <span>{` ${tCommon("pp")}`}</span>}
      </span>
      <span aria-hidden>·</span>
      <span className="whitespace-nowrap">{left > 0 ? t("spotsFree", { count: left }) : t("crewComplete")}</span>
      <span aria-hidden className="max-lg:hidden">·</span>
      <span className="whitespace-nowrap max-lg:hidden">{format.stayDates(stay)}</span>
    </span>
  );
  // Black, the text light (CLAUDE.md "Hausseite je Nutzerstatus"): --action-bg / --action-text – in dark mode the other way round.
  const shell = CAPSULE_SHELL;

  let capsule: ReactNode;
  if (viewer !== "visitor") capsule = <CrewCapsule stay={stay} viewer={viewer} info={info} onPay={onPay} onWithdraw={() => { setConfirmWithdraw(true); setReqMenu(true); }} withdrawRef={capsuleRef} />;
  else if (action.kind === "other")
    capsule = (
      // The WHOLE capsule is the button here too (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten" – the regression of a black inner
      // button): the page's own action shows as text after a dot; a click anywhere on the capsule runs it.
      <div
        data-house-capsule="other"
        role="region"
        aria-label={tCta("region")}
        onClick={(e) => {
          const inner = (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-capsule-action] :is(button, a)");
          if (inner && !inner.contains(e.target as Node)) inner.click();
        }}
        className={cn(shell, "group cursor-pointer overflow-x-auto pr-4 transition-colors duration-150 [scrollbar-width:none] hover:bg-(--action-hover) md:overflow-visible")}
      >
        {info}
        <span aria-hidden className="text-small text-(--action-text)/60">·</span>
        <span data-capsule-action className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-small font-semibold text-(--action-text) [&_:is(button,a)]:h-auto! [&_:is(button,a)]:min-h-0! [&_:is(button,a)]:min-w-0! [&_:is(button,a)]:bg-transparent! [&_:is(button,a)]:p-0! [&_:is(button,a)]:text-small! [&_:is(button,a)]:font-semibold! [&_:is(button,a)]:text-(--action-text)! [&_:is(button,a)]:shadow-none! [&_svg]:hidden">
          {cta}
          <span aria-hidden className="text-signal">→</span>
        </span>
      </div>
    );
  else if (tooMany && mode !== "open" && action.kind !== "chat" && action.kind !== "pay" && action.kind !== "notify")
    capsule = (
      <div data-house-capsule="tooMany" role="region" aria-label={tCta("region")} className={shell}>
        {info}
        <span className="flex min-w-0 items-center gap-1.5 pr-4 text-small text-(--action-text)/70">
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
        <span aria-hidden className="text-small text-(--action-text)/60">·</span>
        <span aria-disabled className="whitespace-nowrap text-small font-medium text-(--action-text)/60">
          {label}
        </span>
        <span className="flex shrink-0 items-center gap-1 pr-2 text-small text-(--action-text)/70" data-tooltip-info={tCta("noSpotHint")}>
          <SaveButton stay={stay} variant="surface" />
        </span>
      </div>
    );
  else if (action.kind === "inviteOnly")
    capsule = (
      <div data-house-capsule="inviteOnly" role="region" aria-label={tCta("region")} className={shell}>
        {info}
        <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap pr-4 text-small text-(--action-text)/70">
          <Lock aria-hidden className="size-3.5" strokeWidth={2} />
          {label}
        </span>
      </div>
    );
  else {
    const strong = action.kind === "request" || action.kind === "join" || action.kind === "pay" || action.kind === "chat" || action.kind === "manage";
    capsule = (
      // The WHOLE capsule is the button – the price, the spots and the date say what it is about, the text after the dot what it does.
      <button ref={capsuleRef} type="button" onClick={run} aria-expanded={action.kind === "requested" ? reqMenu : undefined} data-house-capsule={action.kind} data-preview-action aria-haspopup={action.kind === "request" ? "dialog" : action.kind === "requested" ? "menu" : undefined} className={cn(shell, "float-press group cursor-pointer text-left transition-colors duration-150 hover:bg-(--action-hover)")}>
        {info}
        {/* No inner button (CLAUDE.md "House-Seite: Kopf nur Chip + Titel"): the action as text, after a dot – the capsule is the button. */}
        <span aria-hidden className="text-small text-(--action-text)/60">·</span>
        <span data-capsule-action className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap pr-4 text-small text-(--action-text)", strong ? "font-semibold" : "font-medium")}>
          {label}
          {strong && <span aria-hidden className="text-signal">→</span>}
          {action.badge ? <CountBadge count={action.badge} inline label={tCta("badge", { count: action.badge })} className="ml-1.5" /> : null}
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
              <li key={`${stay.id}-${i}`} className="flex items-center gap-3 text-small">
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

/**
 * The head (CLAUDE.md "House-Seite: linksbündig, Fakten-Panel, Extras"): only the title, left on Explore's edge – the crew row follows. Behind
 * it the page's ground – no tint from the cover any more (CLAUDE.md "Hausseite je Nutzerstatus").
 */
function HouseHead({ stay }: { stay: Stay }) {
  return (
    <div data-house-head className="relative">
      <div className={cn(HOUSE_WIDTH, "pt-6")}>
        {/* About a third smaller than the display size (text-hero: 32px phones → 44px desktop), at most two lines, no icon beside it. */}
        <h1 id="house-title" className="line-clamp-2 max-w-[28ch] pb-[0.1em] text-hero text-ink [text-wrap:balance]">
          {stay.title}
        </h1>
      </div>
    </div>
  );
}

/** The public details for the crew (CLAUDE.md "Hausseite je Nutzerstatus"): folded at the very bottom – "About this House ▾". */
function HouseDetailsFold({ folded, children }: { folded: boolean; children: ReactNode }) {
  const t = useTranslations("house.page.detail.viewer");
  if (!folded) return <>{children}</>;
  return (
    <details data-house-details-fold className="group order-last flex flex-col">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-2 text-body font-semibold text-ink [&::-webkit-details-marker]:hidden">
        {t("aboutHouse")}
        <ChevronDown aria-hidden className="size-4 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="pt-6">{children}</div>
    </details>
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
