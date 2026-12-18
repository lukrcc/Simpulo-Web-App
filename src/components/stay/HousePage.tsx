"use client";

// The published House page (CLAUDE.md "House-Detail"), one layout for every width:
//   – a fixed head row like the home page's top bar (the same height, top distance and sides): ‹ Back · the booking capsule · ♡ ⤴ ⋯ – on its
//     own ground (the page's tone, a light blur, a fine line from the first pixel scrolled), the global top bar steps aside (globals.css);
//   – the hero: the gallery (with the host's pill – no buttons on the photo) and the dark box (label, title, dates, interests, the vibe line,
//     the crew, the host with 💬), about 55 / 45, one height;
//   – the text in two columns: Why I'm hosting · Who I'm looking for | The place (never the exact place – that's for members in the House
//     chat) · A typical day · House rules (only with data);
//   – "More houses like this" under it (the caller).
// Phones: the head row is ‹ Back and the icons, the capsule a fixed bar at the bottom; the hero in one column.
import { shadeOf } from "@/components/HouseCard";
import { Img } from "@/components/ui/Img";
import { HousePhotos } from "@/components/stay/HousePhotos";
import { canSeePlaceUrl } from "@/lib/placeAccess";
import { useLinkPreview } from "@/lib/useLinkPreview";
import { useHydrated } from "@/lib/useHydrated";
import { COVER_PHOTO_POOLS, coverCreditOf } from "@/lib/covers/getHouseCover";
import { BadgeCheck, ChevronLeft, Globe, Lock, MessageCircle, Share, TriangleAlert, UserCheck, Home } from "lucide-react";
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
import { interestEmoji } from "@/config/interests";
import { livingOf as personLivingOf } from "@/config/living";
import { useFormat } from "@/i18n/format";
import { joinModeOf, lifestyleOf, livingOf } from "@/lib/houseModel";
import { useHouseOrigin } from "@/lib/houseOrigin";
import { useIntoName } from "@/components/profile/IntoSkills";
import { crewInterests, INTO_ICON, sharedSkills } from "@/lib/crewProfile";
import { crewThreadId } from "@/lib/links";
import { placeStatusOf } from "@/lib/placeStatus";
import { crewInOf, isCrewMember, isInvitedTo, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { isVerified } from "@/lib/verification";
import { cn, firstName, housePhotos, openSpots, stayNights } from "@/lib/utils";
import { LivedHere } from "./HouseDesktop";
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
      <HouseHeadBar stay={stay} capsule={capsule} onShare={onShare} moreMenu={moreMenu} />
      {/* Phones: the head row is fixed over the page (the mobile header steps aside) – this keeps its room. */}
      <div aria-hidden className="h-[calc(var(--band-h)+72px)] md:hidden" />
      <div className="page-grid flex flex-col gap-(--section-gap) pt-2 md:pt-3">
        {stay.forming && <FormingBanner stay={stay} />}
        <HouseHero archive={archive} stay={stay} host={host} crew={crew} conflict={conflict} onMessageHost={onMessageHost} />
        {(notice || note || personal) && (
          <div data-house-notes className="flex flex-col gap-3 text-body text-muted md:max-w-[760px]">
            {notice && <p>{notice}</p>}
            {note && <p>{note}</p>}
            {personal}
          </div>
        )}
        {/* ONE text block (CLAUDE.md "House-Detail": Text = ein Block „About this House“), one column, at most ~680px of text. */}
        <div className="flex max-w-[680px] flex-col gap-12">
          <AboutHouse stay={stay} />
          {!archive && <CrewFaces stay={stay} crew={crew} />}
          <CrewSummaryTile stay={stay} crew={crew} />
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
      {panel && onSendRequest && <RequestDialog stay={stay} left={left} onSend={onSendRequest} onClose={closePanel} />}
      {manage && mine && isGroup(mine) && <ManageRequestDialog stay={stay} request={mine} onClose={() => setManage(false)} />}
    </div>
  );
}

/**
 * The hero: the gallery (about 55 %) and the dark box (45 %), one height, rounded. The gallery is the House card with the host's pill – no
 * ♡ on the photo (it's in the head row). The dark box: label, title, dates · nights · area, the interests, the vibe line, the crew (a face
 * opens the person's card), a line, the host. The box has no fixed height – its content from the top, the host right under it; a minimum height
 * that suits the photo, and the gallery follows the box's height (object-fit: cover).
 */
function HouseHero({ archive, stay, host, crew, conflict, onMessageHost }: { archive: boolean; stay: Stay; host?: User; crew: User[]; conflict?: ReactNode; onMessageHost?: () => void }) {
  const t = useTranslations("house.page.detail");
  const tModel = useTranslations("house.model");
  const tLiving = useTranslations("profile.living");
  const format = useFormat();
  const store = useStore();
  const city = stay.location.city || stay.city || stay.region.split(",")[0];
  const place = stay.location.area ? `${stay.location.area}, ${city}` : city;
  const languages = [...new Set([stay.language, ...(stay.languages ?? [])].filter(Boolean).map(format.language))].slice(0, 3);
  const hostRhythm = host ? personLivingOf(host).rhythm : undefined;
  const vibeLine = [
    hostRhythm ? tLiving(`rhythm.${hostRhythm}`) : null,
    stay.houseVibe ? t(`vibe.${stay.houseVibe}`) : tModel(`lifestyles.${lifestyleOf(stay)}.name`),
    languages.join(", ") || null,
  ].filter((x): x is string => Boolean(x));
  const interests = (stay.tags?.length ? stay.tags : stay.interests ?? []).slice(0, 6);
  // The place as a line (CLAUDE.md "House-Detail"): its kind and own/shared room – never the place itself (the House chat has that).
  const tPlace = useTranslations("house.page.detail.placeLine");
  const kind = accommodationOf(stay.accommodationType);
  const roomKind = livingOf(stay).room;
  const pStatus = placeStatusOf(stay);
  const hostHouses = host ? store.stays.filter((s) => s.hostId === host.id && !s.isExample && s.status !== "draft" && s.status !== "draft_unclaimed").length : 0;
  return (
    <div data-house-hero className="grid gap-(--card-gap) md:grid-cols-[minmax(0,40fr)_minmax(0,60fr)]">
      {/* The hero shows the PLACE, not the social title picture (CLAUDE.md "Explore-Karten = soziales Titelbild" › House-Seite): a chosen
          place's photos; an outside link's preview for members and those who asked to join; otherwise a quiet placeholder. */}
      <div className="flex min-w-0 flex-col gap-1.5">
        <PlaceHero stay={stay} />
      </div>
      <div data-house-box className="ground-dark flex min-w-0 flex-col rounded-(--card-radius) p-6 text-ink md:p-7">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-nav font-semibold text-muted">
            {stay.customVibe?.trim() || format.vibe(stay.vibe)} · {tModel(`lifestyles.${lifestyleOf(stay)}.name`)}
          </p>
          <JoinModeMark stay={stay} />
        </div>
        <h1 id="house-title" className="mt-2 line-clamp-2 pb-[0.1em] text-h1 text-ink [text-wrap:balance]">
          {stay.title}
        </h1>
        <p className="mt-2 text-body-lg text-muted">
          {stay.datesOpen ? `${format.stayDatesLong(stay)} · ${place}` : `${format.stayDatesLong(stay)} · ${format.nights(stayNights(stay))} · ${place}`}
        </p>
        {interests.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {interests.map((i) => (
              <li key={i} className="rounded-full bg-ink/10 px-3 py-1.5 text-small font-medium text-ink">
                <span aria-hidden>{interestEmoji(i)} </span>
                {i}
              </li>
            ))}
          </ul>
        )}
        {vibeLine.length > 0 && <p className="mt-3 text-small text-muted">{vibeLine.join(" · ")}</p>}
        <p data-house-place-line className="mt-2 text-small text-muted">
          {[
            `🏢 ${kind ? tPlace("kindOf", { kind: kind.type.label }) : tPlace("kindOpen")}`,
            tPlace(roomKind === "shared" ? "sharedRoom" : "ownRoom"),
            `🔒 ${tPlace("exactAfter")}`,
            pStatus === "booked" ? tPlace("statusBooked") : pStatus === "crew_decides" ? tPlace("statusTogether") : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {archive ? <LivedHere count={crew.length} /> : <CrewRow stay={stay} crew={crew} />}
        {conflict && (
          <p data-house-conflict className="mt-4 flex items-center gap-2 text-small text-muted">
            <TriangleAlert aria-hidden className="size-4 shrink-0 text-(--warn-text)" />
            {conflict}
          </p>
        )}
        {host && (
          <div data-house-host className="mt-6 flex items-center gap-3 border-t border-line pt-5">
            <ProfileTrigger userId={host.id} label={t("hostedBy", { name: firstName(host) })} className="shrink-0 rounded-full">
              <PersonPhoto src={host.photos[0]} alt="" name={host.name} size={48} className="size-12" />
            </ProfileTrigger>
            <div className="min-w-0 flex-1">
              <ProfileTrigger userId={host.id} className="flex max-w-full items-center gap-1 text-left text-body font-semibold text-ink hover:underline">
                <span className="truncate">{t("hostedBy", { name: firstName(host) })}</span>
                {isVerified(host) && <BadgeCheck aria-hidden className="size-4 shrink-0 text-ink" />}
              </ProfileTrigger>
              <p className="truncate text-small text-muted">
                {t("hostHouses", { count: hostHouses })}
                {stay.placeId ? ` · ${t("livesHere")}` : ""}
              </p>
            </div>
            {onMessageHost && (
              <button type="button" onClick={onMessageHost} aria-label={t("messageHost", { name: firstName(host) })} data-preview-action className="grid size-10 shrink-0 place-items-center rounded-full bg-ink/10 text-ink transition-colors hover:bg-ink/18">
                <MessageCircle aria-hidden className="size-5" />
              </button>
            )}
          </div>
        )}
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

/**
 * "The crew" (CLAUDE.md "Interessen, Skills, Crew-Art"): counted from the members' profiles – the top 5 interests ("Surf ×3") and the skills
 * they can share, never who said what. With the host's "What kind of crew?" its label. Nobody said anything yet: one quiet line.
 */
function CrewSummaryTile({ stay, crew }: { stay: Stay; crew: User[] }) {
  const t = useTranslations("crewProfile");
  const tMix = useTranslations("crewMix");
  const name = useIntoName();
  const interests = crewInterests(crew, 5);
  const skills = sharedSkills(crew);
  return (
    <section data-crew-summary aria-labelledby="house-crew-summary" className="rounded-(--card-radius) bg-(--surface) p-6 shadow-(--shadow-card)">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="house-crew-summary" className="text-subhead text-ink">
          {t("tileTitle")}
        </h2>
        {stay.crewMix && <span className="rounded-full bg-(--fill) px-3 py-1 text-small font-semibold text-ink">{tMix(`${stay.crewMix}.card`)}</span>}
      </div>
      {interests.length === 0 && skills.length === 0 ? (
        <p className="mt-3 text-body text-muted">{t("tileEmpty")}</p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          {interests.length > 0 && (
            <div>
              <h3 className="text-small font-semibold text-muted">{t("tileInto")}</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {interests.map(({ key, count }) => {
                  const Icon = INTO_ICON[key];
                  return (
                    <li key={key} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-(--fill) px-3.5 text-nav font-medium text-ink">
                      <Icon aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
                      {count > 1 ? t("times", { name: name(key), count }) : name(key)}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {skills.length > 0 && (
            <div>
              <h3 className="text-small font-semibold text-muted">{t("tileSkills")}</h3>
              <p className="mt-2 text-body text-ink">{skills.map((s) => s.key).join(" · ")}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** The crew: faces 40px (a click opens the person's card), each open spot a dashed circle, then "{n} spots left" or "Crew complete". */
function CrewRow({ stay, crew }: { stay: Stay; crew: User[] }) {
  const t = useTranslations("house.page.detail");
  const store = useStore();
  const faceOf = useCrewFaceOf(stay);
  const left = Math.max(0, Math.min(openSpots(stay), stay.spotsTotal - crewInOf(store, stay)));
  const people = crew.slice(0, 8);
  const empty = Math.min(left, Math.max(0, 8 - people.length));
  return (
    <div data-crew-line className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <ul aria-label={t("crew")} className="flex items-center gap-2">
        {people.map((member) => (
          <li key={member.id}>
            {faceOf(member) === "hidden" ? (
              <span aria-hidden className="block size-10 rounded-full bg-ink/14" />
            ) : (
              <ProfileTrigger userId={member.id} label={firstName(member)} className="block rounded-full">
                <PersonPhoto src={member.photos[0]} alt="" name={member.name} size={40} className="size-10" />
              </ProfileTrigger>
            )}
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <li key={`open-${i}`} aria-hidden className="size-10 rounded-full border border-dashed border-ink/35" />
        ))}
      </ul>
      <span className="text-body text-ink">{left > 0 ? t("spotsLeft", { count: left }) : t("crewComplete")}</span>
    </div>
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

/** The crew as its own section under the cover (CLAUDE.md "Karten: ein großes Foto"): profile pictures and first names, as the viewer may see
 *  them (config/privacy.ts – hidden people only count), then the free spots as empty circles. */
function CrewFaces({ stay, crew }: { stay: Stay; crew: User[] }) {
  const t = useTranslations("crewProfile");
  const tModel = useTranslations("house.model");
  const store = useStore();
  const faceOf = useCrewFaceOf(stay);
  const host = crew.find((u) => u.id === stay.hostId);
  const people = [...(host ? [host] : []), ...crew.filter((u) => u.id !== stay.hostId)];
  const shown = people.filter((u) => faceOf(u) !== "hidden");
  const inCrew = crewInOf(store, stay);
  const free = Math.max(0, stay.spotsTotal - inCrew);
  return (
    <section data-house-crew aria-labelledby="house-crew" className="flex flex-col gap-4">
      <h2 id="house-crew" className="flex items-baseline justify-between gap-3 text-subhead text-ink">
        {t("tileTitle")}
        <span className="text-body font-normal text-muted">{tModel("ofTotal", { in: inCrew, total: stay.spotsTotal })}</span>
      </h2>
      <ul className="flex flex-wrap gap-4">
        {shown.map((u) => (
          <li key={u.id} className="flex w-16 flex-col items-center gap-1.5">
            <ProfileTrigger userId={u.id} className="rounded-full">
              <PersonPhoto src={u.photos[0]} alt={u.name} name={u.name} size={56} className={cn("size-14 rounded-full", faceOf(u) === "blurred" && "blur-[3px]")} />
            </ProfileTrigger>
            <span className="w-full truncate text-center text-small text-ink">{faceOf(u) === "blurred" ? "" : u.name.split(" ")[0]}</span>
          </li>
        ))}
        {Array.from({ length: Math.min(free, 8) }, (_, i) => (
          <li key={`free-${i}`} aria-hidden className="flex w-16 flex-col items-center gap-1.5">
            <span className="size-14 rounded-full border-2 border-dashed border-ink/20" />
          </li>
        ))}
      </ul>
    </section>
  );
}

const HERO_BOX = "relative overflow-hidden rounded-(--card-radius) max-md:aspect-video md:flex-1 md:min-h-[clamp(360px,calc((100vw-2*var(--page-gutter))*0.4*1.25),640px)]";

/** The House page's hero: where the crew will live. Place chosen → its photos (gallery). Outside link → the listing's preview with its picture
 *  only for the host, the crew and anyone who asked to join (plus "View listing ↗"); everyone else "Place: <area> · link shared with members".
 *  No place yet → "Place not chosen yet – the crew picks it together". */
function PlaceHero({ stay }: { stay: Stay }) {
  const t = useTranslations("house.page.placeHero");
  const store = useStore();
  const me = store.currentUserId;
  const hydrated = useHydrated();
  const place = store.places.find((p) => p.id === (stay.simpuloPlaceId ?? stay.placeId));
  const url = stay.listing?.url ?? stay.accommodationLink ?? stay.placeChoice?.url ?? null;
  const asked = !!me && store.joinRequests.some((r) => r.stayId === stay.id && r.userId === me && r.status !== "declined");
  const member = hydrated && (canSeePlaceUrl(stay, me, store.joinRequests) || asked);
  const preview = useLinkPreview(member && !place?.photos.length ? url : null, stay.listing?.title);
  const city = stay.location.city || stay.city;
  const area = stay.location.area ? `${stay.location.area}, ${city}` : city;
  if (place?.photos.length) {
    return (
      <div data-place-hero="place" className={HERO_BOX}>
        <HousePhotos photos={place.photos} title={place.name} />
      </div>
    );
  }
  if (url && member && preview) {
    return (
      <div data-place-hero="listing" className={cn(HERO_BOX, "bg-(--fill)")}>
        {preview.imageUrl ? <Img src={preview.imageUrl} alt="" fill sizes="(min-width: 744px) 40vw, 100vw" className="object-cover" unoptimized /> : null}
        <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: shadeOf() }} />
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-5 text-on-image">
          <p className="line-clamp-2 text-h3 font-semibold">{preview.title || area}</p>
          <p className="text-small text-on-image/85">{preview.domain}</p>
          <a href={url} target="_blank" rel="noreferrer" className="w-fit rounded-full bg-plate px-4 py-2 text-small font-semibold text-(--plate-ink)">
            {t("viewListing")}
          </a>
        </div>
      </div>
    );
  }
  return (
    <div data-place-hero={url ? "members" : "none"} className={cn(HERO_BOX, "grid place-items-center bg-(--fill) p-6 text-center")}>
      <div className="flex max-w-[24rem] flex-col items-center gap-3">
        <span aria-hidden className="grid size-12 place-items-center rounded-full bg-(--surface) text-muted">
          <Home className="size-6" strokeWidth={1.75} />
        </span>
        <p className="text-body-lg text-ink">{url ? t("linkMembers", { place: area }) : t("notChosen")}</p>
      </div>
    </div>
  );
}

