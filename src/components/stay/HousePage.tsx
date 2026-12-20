"use client";

// The published House page (CLAUDE.md "House-Detail"), one layout for every width:
//   – a fixed head row like the home page's top bar (the same height, top distance and sides): ‹ Back · the booking capsule · ♡ ⤴ ⋯ – on its
//     own ground (the page's tone, a light blur, a fine line from the first pixel scrolled), the global top bar steps aside (globals.css);
//   – the hero on the page's surface (CLAUDE.md "House-Seite – Kopfbereich und Crew-Liste"): the cover 4:3 (~40 %) and the head (category,
//     title, dates, price pp, kind · rooms, tags, the Join / Request capsule);
//   – then one column: The crew · N of M (a list, the host first) · About this House · The place · House rules · Costs;
//   – "More houses like this" under it (the caller).
// Phones: the head row is ‹ Back and the icons, the capsule a fixed bar at the bottom; the hero in one column.
import { Img } from "@/components/ui/Img";
import { HousePhotos } from "@/components/stay/HousePhotos";
import { canSeePlaceUrl } from "@/lib/placeAccess";
import { useHydrated } from "@/lib/useHydrated";
import { cardCoverOf, COVER_PHOTO_POOLS, coverCreditOf } from "@/lib/covers/getHouseCover";
import { interestOf } from "@/lib/data/taxonomy";
import { useInterestName } from "@/components/creator/TaxonomySteps";
import { priceForMember } from "@/lib/pricing";
import { ShareBreakdown } from "@/components/ui/ShareBreakdown";
import { BadgeCheck, ChevronLeft, Globe, Lock, MessageCircle, Share, Repeat, TriangleAlert, UserCheck, Video } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { CurrencySheet } from "@/components/layout/CurrencyPicker";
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
  /** The other states' main action (invite, waitlist, pay, reserve, the host's, an example's) – StayDetail's */
  cta: ReactNode;
  /** The plain request as a sheet (phones, and wherever the panel can't open) */
  onRequest?: () => void;
  /** The plain request as the panel under the capsule (from 744px) – after sign-in, quick intro and ID check */
  onOpenRequest?: (open: () => void) => void;
  onSendRequest?: RequestPanelSend;
  onShare?: () => void;
  /** "⋯": Show QR code · Report (StayDetail's menu, buttonClassName HEAD_ROUND) */
  moreMenu?: ReactNode;
  /** 💬 beside the host */
  onMessageHost?: () => void;
  /** "You're in Founder Lisbon on these dates" – in the dark box */
  conflict?: ReactNode;
  /** Lines that used to stand by the action (waitlist, reserved, women only …) */
  notice?: ReactNode;
  note?: ReactNode;
  /** What applies only to you (an invite, your share, a photo request …) – over the text */
  personal?: ReactNode;
  /** Under "About this House": the House's own extras (an open vote, the host's offer, the rooms) – one column */
  extras?: ReactNode;
  after?: ReactNode;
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

export function HousePage({ archive = false, stay, host, crew, cta, onRequest, onOpenRequest, onSendRequest, onShare, moreMenu, onMessageHost, conflict, notice, note, personal, extras, after }: HousePageProps) {
  const capsule = archive ? null : <BookingCapsule stay={stay} cta={cta} onRequest={onRequest} onOpenRequest={onOpenRequest} onSendRequest={onSendRequest} />;
  return (
    <div data-house-page className="flex flex-col">
      {/* The booking capsule now stands in the hero (CLAUDE.md "House-Seite – Kopfbereich und Crew-Liste"); the head row keeps ‹ Back and ♡ ⤴ ⋯. */}
      <HouseHeadBar stay={stay} capsule={null} onShare={onShare} moreMenu={moreMenu} />
      {/* Phones: the head row is fixed over the page (the mobile header steps aside) – this keeps its room. */}
      <div aria-hidden className="h-[calc(var(--band-h)+72px)] md:hidden" />
      <div className="page-grid flex flex-col gap-(--section-gap) pt-2 md:pt-3">
        {stay.forming && <FormingBanner stay={stay} />}
        <HouseHero stay={stay} conflict={conflict} capsule={capsule} />
        {(notice || note || personal) && (
          <div data-house-notes className="flex flex-col gap-3 text-body text-muted md:max-w-[760px]">
            {notice && <p>{notice}</p>}
            {note && <p>{note}</p>}
            {personal}
          </div>
        )}
        {/* ONE text block (CLAUDE.md "House-Detail": Text = ein Block „About this House“), one column, at most ~680px of text. */}
        {/* The crew as a list, then About this House · The place · House rules · Costs (CLAUDE.md "House-Seite – Kopfbereich und Crew-Liste"). */}
        <div className="flex max-w-[680px] flex-col gap-12">
          {archive ? <LivedHere count={crew.length} /> : <CrewList stay={stay} crew={crew} onMessageHost={onMessageHost} />}
          <AboutHouse stay={stay} />
          <PlaceSection stay={stay} />
          <HouseRulesSection stay={stay} />
          <EarlierSeasons stay={stay} />
          {!archive && <CostsSection stay={stay} />}
          {extras}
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
 * The fixed head row (CLAUDE.md "House-Detail"): the home page's top bar's height, top distance and sides; grid 1fr · auto · 1fr – ‹ Back ·
 * the capsule (from 744px) · ♡ ⤴ ⋯. Its own ground: the page's tone with a light blur, a fine line only once the page is scrolled. Its mark
 * (data-house-head-bar) hides the global top bar and the phone's header (globals.css).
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
      <div className="page-grid grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Link href={backHref} onClick={back} className="material float-press inline-flex h-11 items-center gap-0.5 justify-self-start rounded-full pl-2.5 pr-4 text-body font-medium text-ink md:h-(--float-top-h)">
          <ChevronLeft aria-hidden className="size-[18px]" />
          {t(`backTo.${origin?.origin ?? "explore"}`)}
        </Link>
        <div className="max-md:hidden">{capsule}</div>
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
 * The booking capsule – the viewer's state:
 *   not in + request: "€X pp ⓘ · N of M in · [Request to join]"   ·   not in + open: "… · [Join]" (straight in, after the same sign-in gates)
 *   not in + private, without a valid invite: "🔒 Invite only" – no button (CLAUDE.md "Beitritts-Modus pro House")
 *   asked: "€X pp · Request sent ⏳ · [Cancel]"   ·   in: "€X pp · You're in 🎉 · [Open the House chat]"
 *   full and not in: "Crew complete · [Find similar Houses]" (to "More houses like this")
 * Every other state (an invite, the waitlist, paying, the host …): "€X pp ⓘ · N of M in" and StayDetail's own action.
 * ⓘ: how the price adds up.
 */
function BookingCapsule({ stay, cta, onRequest, onOpenRequest, onSendRequest }: { stay: Stay; cta: ReactNode; onRequest?: () => void; onOpenRequest?: (open: () => void) => void; onSendRequest?: RequestPanelSend }) {
  const t = useTranslations("house.page.detail");
  const tCommon = useTranslations("common");
  const store = useStore();
  const price = useViewerPrice(stay);
  const [currency, setCurrency] = useState(false);
  const [panel, setPanel] = useState(false);
  const [manage, setManage] = useState(false);
  const now = useNow();

  const me = store.currentUserId;
  const isHost = me === stay.hostId;
  const mine = me ? store.joinRequests.findLast((r) => r.stayId === stay.id && r.userId === me) : undefined;
  const isIn = !isHost && Boolean(me) && (mine?.status === "accepted" || isCrewMember(store, stay, me));
  const asked = !isHost && (mine?.status === "pending" || mine?.status === "waitlist_requested");
  const inCrew = crewInOf(store, stay);
  const left = Math.max(0, Math.min(openSpots(stay), stay.spotsTotal - inCrew));
  const full = !isHost && !isIn && !asked && left === 0;
  const plain = Boolean(onRequest || (onOpenRequest && onSendRequest));
  const mode = joinModeOf(stay);
  // Private: only someone with a valid invite (an open invite to this House) gets in – through the invite's own action.
  const lockedOut = mode === "private" && !isHost && !isIn && !asked && !isInvitedTo(store, stay.id);

  const closePanel = useCallback(() => setPanel(false), []);
  const startRequest = () => {
    // The centred pop-up (phones: a bottom sheet) – after sign-in, quick intro and ID check; without it the old sheet.
    if (mode === "open") {
      // Open: straight in – the same gates (sign-in, quick intro, ID) and then the join, no request.
      // A Content house asks "I'm OK being filmed in shared spaces" first – through the pop-up, which then joins.
      if (onOpenRequest && stay.contentHouse && onSendRequest) return onOpenRequest(() => setPanel(true));
      if (onOpenRequest) return onOpenRequest(() => store.joinOpenHouse(stay.id));
      return onRequest?.();
    }
    if (onOpenRequest && onSendRequest) return onOpenRequest(() => setPanel(true));
    onRequest?.();
  };

  const priceInfo = [
    t("priceLine", { price: price.amount ?? price.label, est: price.estimated ? "yes" : "no" }),
    t("includesFee"),
    ...(price.cap ? [t("max", { price: price.cap })] : []),
    t("payAfter"),
  ].join(" · ");
  const priceEl = (
    <span className="flex shrink-0 items-center gap-1 pl-3 text-small text-ink">
      <button type="button" onClick={() => setCurrency(true)} aria-label={t("priceInfo")} className="inline-flex items-baseline gap-1 whitespace-nowrap underline-offset-4 hover:underline">
        <span className="text-body font-semibold tabular-nums">{price.amount ?? price.label}</span>
        {price.amount && <span className="text-muted">{price.estimated ? `${tCommon("pp")} ${tCommon("estimated")}` : tCommon("pp")}</span>}
      </button>
      <button type="button" aria-label={t("priceInfo")} data-tooltip-info={priceInfo} className="grid size-6 place-items-center rounded-full text-muted transition-colors hover:text-ink">
        <span aria-hidden className="text-small font-semibold">ⓘ</span>
      </button>
    </span>
  );
  const middle = (text: string) => <span className="shrink-0 whitespace-nowrap text-small text-muted">{text}</span>;
  // The capsule's own 4px all round (CLAUDE.md "House-Detail"): the button is the capsule's height minus 2 × 4px, fully round.
  const button = "inline-flex h-full items-center whitespace-nowrap rounded-full px-4 text-small font-semibold";

  let body: ReactNode;
  if (lockedOut)
    body = (
      <>
        {priceEl}
        <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap pr-4 text-small text-muted">
          <Lock aria-hidden className="size-3.5" strokeWidth={2} />
          {t("inviteOnly")}
        </span>
      </>
    );
  else if (full)
    body = (
      <>
        {middle(t("crewComplete"))}
        <button type="button" onClick={() => document.getElementById("house-more")?.scrollIntoView({ behavior: "smooth", block: "start" })} className={cn(buttonStyles("brand", "sm"), button)}>
          {t("findSimilar")}
        </button>
      </>
    );
  else if (isIn)
    body = (
      <>
        {priceEl}
        {middle(t("youreIn"))}
        <Link href={`/messages/${crewThreadId(stay.id)}`} className={cn(buttonStyles("brand", "sm"), button)}>
          {t("openChat")}
        </Link>
      </>
    );
  else if (asked) {
    // A group request (CLAUDE.md "Gemeinsam beitreten = Gruppen-Anfrage"): "1 of 2 confirmed" – or who didn't – and Manage.
    const group = mine && isGroup(mine) ? mine : undefined;
    const out = group && now !== null ? membersOf(group).filter((m, i) => i > 0 && missed(m, group, now)) : [];
    const outName = out[0]?.userId ? store.users.find((u) => u.id === out[0].userId) : undefined;
    body = (
      <>
        {priceEl}
        {middle(group ? (out.length ? t("groupMissed", { name: outName ? firstName(outName) : "" }) : t("groupSent", { confirmed: confirmedCount(group), total: membersOf(group).length })) : t("requestSent"))}
        {group ? (
          <button type="button" onClick={() => setManage(true)} className={cn(buttonStyles("secondary", "sm"), button)}>
            {t("manage")}
          </button>
        ) : (
          <button type="button" onClick={() => store.withdrawRequest(stay.id)} className={cn(buttonStyles("secondary", "sm"), button)}>
            {t("cancel")}
          </button>
        )}
      </>
    );
  } else
    body = (
      <>
        {priceEl}
        {middle(t("inOf", { in: inCrew, total: stay.spotsTotal }))}
        {plain && !isHost ? (
          <button type="button" aria-haspopup="dialog" onClick={startRequest} data-preview-action className={cn(buttonStyles("brand", "sm"), button)}>
            {mode === "open" ? t("join") : t("request")}
          </button>
        ) : (
          <span className="flex h-full shrink-0 items-center [&>*]:h-full [&>*]:whitespace-nowrap [&>*]:px-4 [&>*]:text-small [&_svg]:hidden">{cta}</span>
        )}
      </>
    );

  return (
    <div data-house-capsule role="region" aria-label={t("request")} className="material flex h-12 max-w-full items-center gap-3 overflow-x-auto rounded-full p-1 shadow-(--float-shadow) [scrollbar-width:none] md:h-(--float-top-h) md:overflow-visible">
      {body}
      <CurrencySheet open={currency} onClose={() => setCurrency(false)} />
      {panel && onSendRequest && <RequestDialog stay={stay} left={left} onSend={mode === "open" ? (_req, done) => { store.joinOpenHouse(stay.id); done(); } : onSendRequest} onClose={closePanel} />}
      {manage && mine && isGroup(mine) && <ManageRequestDialog stay={stay} request={mine} onClose={() => setManage(false)} />}
    </div>
  );
}

/**
 * The hero (CLAUDE.md "House-Seite – Kopfbereich und Crew-Liste"): no dark box – on the page's surface. Left the cover (getHouseCover, via
 * cardCoverOf – never a listing's picture) in 4:3, about 40 %; right the category line, the title, dates · nights · place, the price per person
 * (all-in), the kind of place · rooms with "Exact place shown after you join", the tags as capsules, a clash ("You're already in …"), and the
 * Join / Request capsule (from 744px; phones keep it as the bar at the bottom).
 */
function HouseHero({ stay, conflict, capsule }: { stay: Stay; conflict?: ReactNode; capsule: ReactNode }) {
  const t = useTranslations("house.page.detail");
  const tModel = useTranslations("house.model");
  const credit = useFormatCredit();
  const tCommon = useTranslations("common");
  const tPlace = useTranslations("house.page.detail.placeLine");
  const format = useFormat();
  const price = useViewerPrice(stay);
  const tagName = useInterestName();
  const city = stay.location.city || stay.city || stay.region.split(",")[0];
  const place = stay.location.area ? `${stay.location.area}, ${city}` : city;
  const cover = cardCoverOf(stay);
  // Tags without emojis and in proper case: a known tag's own word, else the typed one with a capital first letter.
  const tags = [...new Set((stay.tags?.length ? stay.tags : stay.interests ?? []).map((w) => interestOf(w)))].slice(0, 6).map((k) => {
    const word = tagName(k);
    return word.charAt(0).toUpperCase() + word.slice(1);
  });
  const kind = accommodationOf(stay.accommodationType);
  const rooms = stay.roomPlan?.length ?? 0;
  const pStatus = placeStatusOf(stay);
  return (
    <div data-house-hero className="grid items-start gap-(--card-gap) md:grid-cols-[minmax(0,40fr)_minmax(0,60fr)] md:gap-8">
      <div data-house-cover className="relative aspect-4/3 overflow-hidden rounded-(--card-radius) bg-(--fill)">
        {cover && <Img src={cover.src} alt="" fill priority sizes="(min-width: 744px) 40vw, 100vw" className="object-cover" style={cover.focal ? { objectPosition: `${cover.focal.x}% ${cover.focal.y}%` } : undefined} />}
      </div>
      <div data-house-head className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-nav font-semibold text-muted">
            {stay.customVibe?.trim() || format.vibe(stay.vibe)} · {tModel(`lifestyles.${lifestyleOf(stay)}.name`)}
          </p>
          <JoinModeMark stay={stay} />
        </div>
        <h1 id="house-title" className="line-clamp-2 pb-[0.1em] text-h1 text-ink [text-wrap:balance]">
          {stay.title}
        </h1>
        <p className="text-body-lg text-muted">
          {stay.datesOpen ? `${format.stayDatesLong(stay)} · ${place}` : `${format.stayDatesLong(stay)} · ${format.nights(stayNights(stay))} · ${place}`}
        </p>
        <p data-house-price className="flex items-baseline gap-1.5">
          <span className="text-h2 font-semibold tabular-nums text-ink">{price.amount ?? price.label}</span>
          {price.amount && <span className="text-body text-muted">{price.estimated ? `${tCommon("pp")} ${tCommon("estimated")}` : tCommon("pp")}</span>}
        </p>
        <p data-house-place-line className="text-small text-muted">
          {[
            kind ? tPlace("kindOf", { kind: kind.type.label.charAt(0).toUpperCase() + kind.type.label.slice(1) }) : tPlace("kindOpen"),
            rooms > 0 ? tPlace("rooms", { count: rooms }) : null,
            tPlace("exactAfter"),
            pStatus === "booked" ? tPlace("statusBooked") : pStatus === "crew_decides" ? tPlace("statusTogether") : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {tags.length > 0 && (
          <ul aria-label={t("tags")} className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <li key={tag} className="panel-cap cursor-default">
                {tag}
              </li>
            ))}
          </ul>
        )}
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
        {capsule && <div className="mt-2 hidden md:flex">{capsule}</div>}
      </div>
    </div>
  );
}

/**
 * "About this House" (CLAUDE.md "House-Detail": Text = ein Block): the description (what was "Why I'm hosting"), then "Looking for …" (what was
 * "Who I'm looking for") as a second short paragraph, then small "Ages X–Y". A typical day, the House rules and the gallery stay in the data
 * (typicalDay, houseRules, photos) – they're just not shown.
 */
function AboutHouse({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.detail.about");
  const why = stay.whyText.trim();
  const looking = stay.lookingForText.trim();
  if (!why && !looking && !stay.ageRange) return null;
  return (
    <section data-house-about aria-labelledby="house-about">
      <h2 id="house-about" className="text-subhead text-ink">
        {t("title")}
      </h2>
      {why && <p className="mt-3 whitespace-pre-line text-body-lg text-ink">{why}</p>}
      {looking && <p className="mt-4 text-body-lg text-ink">{t("lookingFor", { text: looking })}</p>}
      {stay.ageRange && <p className="mt-3 text-small text-muted">{t("ages", { min: stay.ageRange.min, max: stay.ageRange.max })}</p>}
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

const JOIN_MODE_ICON = { open: Globe, request: UserCheck, private: Lock } as const;

/** How people get in, as a small mark in the House box (CLAUDE.md "Beitritts-Modus pro House") – only here, never on the cards. */
function JoinModeMark({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.detail.joinModeMark");
  const mode = joinModeOf(stay);
  const Icon = JOIN_MODE_ICON[mode];
  return (
    <span data-join-mode={mode} data-tooltip-info={t(`${mode}Info`)} className="inline-flex shrink-0 items-center gap-1.5 text-small text-muted">
      <Icon aria-hidden className="size-3.5" strokeWidth={2} />
      {t(mode)}
    </span>
  );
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
  const tCrew = useTranslations("crewProfile");
  const format = useFormat();
  const store = useStore();
  const faceOf = useCrewFaceOf(stay);
  const intoName = useIntoName();
  const host = crew.find((u) => u.id === stay.hostId);
  const people = [...(host ? [host] : []), ...crew.filter((u) => u.id !== stay.hostId)];
  const inCrew = crewInOf(store, stay);
  const free = Math.max(0, stay.spotsTotal - inCrew);
  const interests = crewInterests(crew, 5);
  return (
    <section data-house-crew aria-labelledby="house-crew" className="flex flex-col gap-3">
      <h2 id="house-crew" className="text-subhead text-ink">
        {t("title", { in: inCrew, total: stay.spotsTotal })}
      </h2>
      <ul className="flex flex-col gap-1">
        {people.map((u) => {
          const face = faceOf(u);
          const isHost = u.id === stay.hostId;
          if (face === "hidden" && !isHost)
            return (
              <li key={u.id} data-crew-row="hidden" className="flex items-center gap-3 py-2">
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
              <ProfileTrigger userId={u.id} label={blurred ? t("member") : firstName(u)} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl text-left">
                <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={40} className={cn("size-10 shrink-0", blurred && "blur-[3px]")} />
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
              </ProfileTrigger>
              {isHost && onMessageHost && (
                <button type="button" onClick={onMessageHost} aria-label={tDetail("messageHost", { name: firstName(u) })} data-preview-action className="grid size-10 shrink-0 place-items-center rounded-full bg-(--fill) text-ink transition-colors hover:bg-ink/12">
                  <MessageCircle aria-hidden className="size-5" />
                </button>
              )}
            </li>
          );
        })}
        {Array.from({ length: Math.min(free, 8) }, (_, i) => (
          <li key={`free-${i}`} data-crew-row="open" className="flex items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-line px-3 py-2">
            <span aria-hidden className="size-10 shrink-0 rounded-full border-[1.5px] border-dashed border-ink/25" />
            <span className="text-body text-muted">{t("openSpot")}</span>
          </li>
        ))}
      </ul>
      {interests.length > 0 && (
        <p className="text-small text-muted">
          {tCrew("tileInto")}: {interests.map(({ key, count }) => (count > 1 ? tCrew("times", { name: intoName(key), count }) : intoName(key))).join(" · ")}
        </p>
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

/** "Costs": the viewer's share – "Your share €660", "What's included" folded (ui/ShareBreakdown, CLAUDE.md "Preisanzeige"). */
function CostsSection({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.detail");
  const store = useStore();
  const hydrated = useHydrated();
  const p = priceForMember(stay, hydrated ? store.currentUserId : null);
  if (!(p.total > 0)) return null;
  return (
    <section data-house-costs aria-labelledby="house-costs" className="flex flex-col gap-3">
      <h2 id="house-costs" className="text-subhead text-ink">
        {t("costsTitle")}
      </h2>
      <ShareBreakdown rentShare={p.rentShare} service={p.service} currency={stay.currency} />
      <p className="text-small text-muted">{t("payAfter")}</p>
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
  const store = useStore();
  const me = store.currentUserId;
  const hydrated = useHydrated();
  const place = store.places.find((p) => p.id === (stay.simpuloPlaceId ?? stay.placeId));
  const url = stay.listing?.url ?? stay.accommodationLink ?? stay.placeChoice?.url ?? null;
  const asked = !!me && store.joinRequests.some((r) => r.stayId === stay.id && r.userId === me && r.status !== "declined");
  const member = hydrated && (canSeePlaceUrl(stay, me, store.joinRequests) || asked);
  const city = stay.location.city || stay.city;
  const area = stay.location.area ? `${stay.location.area}, ${city}` : city;
  return (
    <section data-house-place aria-labelledby="house-place" className="flex flex-col gap-3">
      <h2 id="house-place" className="text-subhead text-ink">
        {tDetail("placeTitle")}
      </h2>
      {place?.photos.length ? (
        <div data-place-hero="place" className="relative aspect-4/3 overflow-hidden rounded-(--card-radius)">
          <HousePhotos photos={place.photos} title={place.name} />
        </div>
      ) : null}
      <p className="text-body-lg text-ink">{place ? place.name : url ? t("linkMembers", { place: area }) : t("notChosen")}</p>
      {!place && url && member && (
        <a href={url} target="_blank" rel="noreferrer" className={cn(buttonStyles("secondary", "sm"), "w-fit")}>
          {t("viewListing")}
        </a>
      )}
    </section>
  );
}
