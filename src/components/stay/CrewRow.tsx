"use client";

// CLAUDE.md "House-Seite: freie Plätze als Einzelkarten": every card has the notch's tab (host "Host ✓", crew the first name, a free spot
// "Free"); each free spot is its own card with an orange edge (FreeSpotCard). The text below is the earlier rule.
// The crew row (CLAUDE.md "House-Detailseite: Crew first"): the House page's most important block, directly under the title. One full-bleed
// row like Explore's (ui/Shelf, the same width formula – [data-house-card-size] + config/explore.ts –, a third of the next card peeking in, no
// loop; under 1024px one card and a fifth of the next). Each person an Explore-sized card (4:5, the tab top left: "Host ✓" or "Crew"), their
// photo large – without one their initials large on their tone; at the bottom name, country · rhythm and 1–2 interests, a small arrow. The
// whole card opens the profile pop-up. The host always first. Then the invites still held (dashed) and the free spots as dashed cards: a
// visitor's first "Your spot?" (their own photo at 40 %, logged out a silhouette – a tap starts the join), the others "+ Request with a
// friend"; the host and the crew "+ Invite someone" (OpenSpotSheet).
import { ArrowUpRight, BadgeCheck, Hourglass, Plus, User as UserIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { CREW_CARD_ASPECT, CREW_CARD_SCALE, HOUSE_CARD_VARS } from "@/config/explore";
import { livingOf as personLivingOf } from "@/config/living";
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { useIntoName } from "@/components/profile/IntoSkills";
import { CardTab } from "@/components/ui/CardTab";
import { Img } from "@/components/ui/Img";
import { NotchedCard } from "@/components/ui/NotchedCard";
import { initialsOf, PersonPhoto, toneOf } from "@/components/ui/PersonPhoto";
import { Shelf } from "@/components/ui/Shelf";
import { useToast } from "@/components/ui/Toast";
import { joinModeOf } from "@/lib/houseModel";
import { useCrewFaceOf } from "@/components/ui/useCrewFaces";
import { useTodayIso } from "@/lib/birthDate";
import { canWithdrawInvite, heldInvites, holdHoursLeft, inviteRoom, openSpotRows, spotRoleOf, spotsOpen } from "@/lib/invites";
import { profilePhotoFor } from "@/lib/privacy";
import type { CrewFaceMode } from "@/config/privacy";
import { crewInOf, getCrew, getCurrentUser, isCrewMember, useStore } from "@/lib/store";
import { getOpenSpotsFor } from "@/lib/crewMix";
import { getOpenSpotCardState, type OpenSpotCardState } from "@/lib/openSpotCard";
import { ConfirmPopover } from "@/components/ui/ConfirmPopover";
import { ManageRequestDialog } from "./RequestPanel";
import type { Stay, User } from "@/lib/types";
import { useHydrated } from "@/lib/useHydrated";
import { useNow } from "@/lib/useNow";
import { isVerified } from "@/lib/verification";
import { cn, firstName } from "@/lib/utils";
import { useFriendLink } from "@/components/InviteSheet";
import { SimpuloQR } from "@/components/SimpuloQR";
import { INVITE_HOLD_H, INVITE_POLICY } from "@/config/policies";
import { inviteSuggestions } from "@/lib/invites";
import { Check, Link2, QrCode, Share, X } from "lucide-react";

/** One card's frame (CLAUDE.md "House-Seite: linksbündig, Fakten-Panel, Extras"): 85 % of a House card's width, 3:4, a rounder corner –
 *  people, not Houses. */
const CARD = "w-[calc(var(--row-card-w)*var(--crew-scale))] shrink-0";
const RADIUS = "rounded-[clamp(20px,calc(var(--row-card-w)*0.1),32px)]";

export function CrewRow({ stay, crew, onJoin }: { stay: Stay; crew: User[]; /** Opens the page's join sheet – the same as the capsule's button; `friendSlot` adds one empty friend slot (a click on an empty circle). The page says why when it can't. */ onJoin?: (opts?: JoinOpts) => void }) {
  const t = useTranslations("house.page.detail.crewRow");
  const tList = useTranslations("house.page.detail.crewList");
  const store = useStore();
  const showToast = useToast();
  const hydrated = useHydrated();
  const now = useNow();
  const today = useTodayIso();
  const faceOf = useCrewFaceOf(stay);
  // The invite opens AT the card (CLAUDE.md "Hausseite je Nutzerstatus") – inline, never a side panel: which free card is open.
  const [inviteAt, setInviteAt] = useState<number | null>(null);
  const [bring, setBring] = useState(false);
  const tWithdraw = useTranslations("withdraw");
  const host = crew.find((u) => u.id === stay.hostId);
  const people = [...(host ? [host] : []), ...crew.filter((u) => u.id !== stay.hostId)];
  const inCrew = crewInOf(store, stay);
  // The viewer is the browser's – the server and the first render see a visitor (CLAUDE.md "Hydration").
  const me = hydrated ? store.currentUserId : null;
  const meUser = hydrated ? getCurrentUser(store) : undefined;
  const open = spotsOpen(stay, today);
  const mine = me ? store.joinRequests.findLast((r) => r.stayId === stay.id && r.userId === me) : undefined;
  const role = spotRoleOf({ isHost: me !== null && me === stay.hostId, isMember: me !== null && isCrewMember(store, stay, me), asked: mine?.status === "pending" || mine?.status === "waitlist_requested" || mine?.status === "invited", open });
  const crewSide = role === "host" || role === "member";
  const invites = open ? heldInvites(store.joinRequests, stay.id) : [];
  const free = open ? openSpotRows(stay, inCrew, invites.length) : 0;
  const canInviteMore = crewSide && inviteRoom(stay, store.joinRequests, stay.id) > 0;
  // The card's state from ONE pure function (lib/openSpotCard, CLAUDE.md "Offene-Plätze-Karte: Zustände nach User-Status").
  const requested = mine?.status === "pending" || mine?.status === "waitlist_requested";
  const noSpotForMe = me !== null && !crewSide && free > 0 && getOpenSpotsFor(stay, meUser?.gender, getCrew(store, stay).map((u) => u.gender)) === 0;
  const state = getOpenSpotCardState({ isHost: role === "host", isMember: role === "member", requested, invited: mine?.status === "invited", noSpotForMe }, { free, open });
  const hostName = host ? firstName(host) : "";
  const vars = { ...HOUSE_CARD_VARS, "--row-peek-phone": 0.2, "--crew-scale": CREW_CARD_SCALE } as CSSProperties;

  return (
    // No heading (CLAUDE.md "House-Seite: Kopf nur Chip + Titel") – the row follows the title; its name stays for screen readers.
    <section id="house-crew" data-house-crew aria-label={tList("title", { in: inCrew, total: stay.spotsTotal })} className="flex scroll-mt-[calc(var(--header-total)+96px)] flex-col">
      <div data-crew-shelf data-house-card-size style={vars}>
        <Shelf variant="flat" top="mt-0">
          {people.map((u) => (
            <PersonCard key={u.id} user={u} face={faceOf(u)} isHost={u.id === stay.hostId} />
          ))}
          {invites.map((inv) => {
            const user = store.users.find((u) => u.id === inv.userId);
            const hours = now === null ? null : holdHoursLeft(inv.reservedUntil, now);
            // Who's invited only for the host and the crew; anyone else sees a quiet held spot.
            const named = crewSide ? user : undefined;
            return (
              <div key={inv.requestId} data-crew-card="invited" style={{ aspectRatio: CREW_CARD_ASPECT }} className={cn(CARD, RADIUS, "flex flex-col items-center justify-center gap-2 border-[1.5px] border-dashed border-line p-5 text-center")}>
                {named ? <PersonPhoto src={named.photos[0]} alt="" name={named.name} size={72} className="size-18 opacity-80" /> : <span aria-hidden className="size-18 rounded-full bg-ink/10" />}
                {named && <span className="text-body font-semibold text-ink">{firstName(named)}</span>}
                <span className="text-small text-muted">
                  {named ? tList("invitedWaiting") : tList("held")}
                  {named && hours !== null ? ` · ${tList("heldFor", { hours })}` : ""}
                </span>
                {canWithdrawInvite(inv, me, stay.hostId) && (
                  <button
                    type="button"
                    onClick={() => {
                      store.withdrawInvite(stay.id, inv.userId);
                      showToast(tList("withdrawn"));
                    }}
                    className="text-small font-semibold text-muted underline-offset-2 transition-colors hover:text-ink hover:underline"
                  >
                    {tList("withdraw")}
                  </button>
                )}
              </div>
            );
          })}
          {/* Each free spot its own card (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten"); a full House has none. */}
          {state !== "hidden" &&
            Array.from({ length: free }, (_, i) => {
              const kind = freeKindOf(state, i, mine?.status === "pending", canInviteMore);
              if (kind === "invite" && inviteAt === i) return <InlineInvite key={`free-${i}`} stay={stay} onClose={() => setInviteAt(null)} />;
              const click =
                kind === "you" || kind === "noSpot" ? (onJoin ? () => onJoin() : null)
                : kind === "friend" ? (state === "requested" ? () => setBring(true) : onJoin ? () => onJoin({ friendSlot: true }) : null)
                : kind === "requested" ? (mine?.status === "pending" ? () => setBring(true) : null)
                : kind === "invite" ? () => setInviteAt(i)
                : null;
              return (
                <FreeSpotCard
                  key={`free-${i}`}
                  kind={kind}
                  me={meUser}
                  hostName={hostName}
                  joinLabel={joinModeOf(stay) === "open" ? t("joinHouse") : t("requestToJoin")}
                  onClick={click}
                  withdraw={
                    kind === "requested" ? (
                      <ConfirmPopover
                        trigger={tWithdraw(mine?.status === "pending" ? "action" : "waitlistAction")}
                        title={tWithdraw(mine?.status === "pending" ? "title" : "waitlistTitle")}
                        text={tWithdraw("text")}
                        confirmLabel={tWithdraw("confirm")}
                        cancelLabel={tWithdraw("keep")}
                        onConfirm={() => {
                          store.withdrawRequest(stay.id);
                          showToast(tWithdraw("toast"));
                        }}
                        triggerClassName="text-small font-semibold text-muted hover:text-ink"
                      />
                    ) : undefined
                  }
                />
              );
            })}
        </Shelf>
      </div>
      {/* "+ Bring a friend": the request's own group – a friend added by link joins the same request (lib/invites, groupAddLink). */}
      {bring && mine && <ManageRequestDialog stay={stay} request={mine} onClose={() => setBring(false)} />}
    </section>
  );
}

/** A person's card: their photo large (initials on their tone without one), the tab "Host ✓" / "Crew", the details at the bottom, an arrow. */
function PersonCard({ user, face, isHost }: { user: User; face: CrewFaceMode; isHost: boolean }) {
  const t = useTranslations("house.page.detail.crewRow");
  const tList = useTranslations("house.page.detail.crewList");
  const tLiving = useTranslations("profile.living");
  const intoName = useIntoName();
  const store = useStore();
  const hidden = face === "hidden" && !isHost;
  const blurred = face === "blurred" && !isHost;
  const photo = hidden ? undefined : profilePhotoFor(store, user, store.currentUserId);
  const name = hidden || blurred ? tList("member") : firstName(user);
  const rhythm = personLivingOf(user).rhythm;
  const details = hidden || blurred ? [] : [user.country || null, rhythm ? tLiving(`rhythm.${rhythm}`) : null].filter((x): x is string => Boolean(x));
  const interests = hidden || blurred ? [] : (user.into ?? []).slice(0, 2).map(intoName);
  // A tab on EVERY card (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten"): the host "Host ✓", the crew their first name.
  const tab = (
    <CardTab
      content={
        <span className="inline-flex max-w-[18ch] items-center gap-1 truncate whitespace-nowrap text-nav text-ink">
          {isHost ? t("host") : name}
          {isHost && isVerified(user) && <BadgeCheck aria-label={tList("verified")} className="size-3.5 shrink-0" />}
        </span>
      }
    />
  );
  const inner = (
    <>
      {photo ? (
        <Img src={photo} alt="" fill sizes="(min-width: 1024px) 30vw, 85vw" loading="lazy" className={cn("object-cover object-[center_22%]", blurred && "scale-110 blur-xl")} />
      ) : hidden ? (
        <span aria-hidden className="absolute inset-0 bg-ink/10" />
      ) : (
        // No photo: the initials large on the person's tone (the avatar's colour, stable from the name).
        <span aria-hidden data-avatar-fallback style={{ backgroundColor: toneOf(user.name) }} className="absolute inset-0 grid place-items-center text-[clamp(48px,calc(var(--row-card-w)*0.32),120px)] font-semibold leading-none text-white">
          {initialsOf(user.name)}
        </span>
      )}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/70 via-black/30 to-transparent" />
      <span className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 p-5 pr-12 text-left text-white">
        {/* The name in the tab already – the host's card says it here (its tab says "Host"). */}
        {isHost && <span className="truncate text-card-title font-semibold">{name}</span>}
        {details.length > 0 && <span className="truncate text-small text-white/85">{details.join(" · ")}</span>}
        {interests.length > 0 && <span className="truncate text-small text-white/85">{interests.join(" · ")}</span>}
      </span>
      <span aria-hidden className="absolute bottom-5 right-5 grid size-8 place-items-center rounded-full bg-white/18 text-white backdrop-blur-sm transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
        <ArrowUpRight className="size-4" />
      </span>
    </>
  );
  const card = (
    <NotchedCard tab={tab} style={{ aspectRatio: CREW_CARD_ASPECT }} className="w-full" clipClassName={cn(RADIUS, "bg-(--fill)")}>
      {inner}
      {/* The card's 1px edge along its own outline (useNotchClip sets the path; the clip keeps half of the 2px stroke). */}
      <svg aria-hidden data-card-edge data-person-edge className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible">
        <path fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      </svg>
    </NotchedCard>
  );
  return (
    <div data-crew-card={isHost ? "host" : hidden ? "hidden" : "member"} className={CARD}>
      {hidden ? (
        card
      ) : (
        <ProfileTrigger userId={user.id} label={name} className="group block w-full cursor-pointer rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)">
          {card}
        </ProfileTrigger>
      )}
    </div>
  );
}

/** How the join sheet opens: with one empty friend slot already added (a "With a friend" card). */
export type JoinOpts = { friendSlot?: boolean };

/** What one free card does – the first leads (your spot, your request), the others follow. */
type FreeKind = "you" | "friend" | "requested" | "invite" | "noSpot" | "plain";

/** The kind of the free card at position i, from the row's state (lib/openSpotCard) – the first card leads, the others follow. */
function freeKindOf(state: Exclude<OpenSpotCardState, "hidden">, i: number, canBring: boolean, canInvite: boolean): FreeKind {
  if (state === "member") return canInvite ? "invite" : "plain";
  if (state === "visitor") return i === 0 ? "you" : "friend";
  // Asked (CLAUDE.md "Hausseite je Nutzerstatus"): every free card "+ With a friend" – the waiting and the withdraw are the capsule's.
  if (state === "requested") return canBring ? "friend" : "plain";
  if (state === "noSpot") return i === 0 ? "noSpot" : "plain";
  return "plain";
}

/**
 * ONE free spot as its own card (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten"): the crew cards' format and notch (tab "Free"), a
 * 1.5px dashed edge in --line (the card's own outline, notch included; solid on hover), the card tone inside – no orange. The first card of a
 * visitor: their own face large, "Your spot?" and "Request to join →"; every further one: "+" in a light neutral circle, "With a friend" – the join sheet with
 * one friend slot. Asked: your face with ⏳, "+ Bring a friend", withdraw. The crew: "+ Invite someone". The WHOLE card is the button.
 */
function FreeSpotCard({ kind, me, hostName, joinLabel, onClick, withdraw }: { kind: FreeKind; me: User | undefined; hostName: string; joinLabel: string; onClick: (() => void) | null; withdraw?: ReactNode }) {
  const t = useTranslations("house.page.detail.crewRow");
  const active = onClick !== null && kind !== "plain";
  const keys = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onClick?.();
  };
  const own = kind === "you" || kind === "requested";
  const title = kind === "you" ? t("yourSpot") : kind === "friend" ? t("withFriend") : kind === "requested" ? t("requested", { host: hostName }) : kind === "invite" ? t("inviteSomeone") : kind === "noSpot" ? t("noSpot") : t("freeSpot");
  const action = kind === "you" ? joinLabel : kind === "friend" ? t("withFriendLine") : kind === "requested" && onClick ? t("bringFriend") : "";
  const face = own ? (
    me ? (
      <span className="relative">
        <PersonPhoto src={me.photos[0]} alt="" name={me.name} size={96} className={cn("size-24 ring-2 ring-(--group-bg)", kind === "requested" && "opacity-80")} />
        {kind === "requested" && (
          <span className="absolute -bottom-0.5 -right-0.5 grid size-7 place-items-center rounded-full bg-(--surface-elevated) text-ink ring-2 ring-(--group-bg)">
            <Hourglass aria-hidden className="size-3.5" strokeWidth={2} />
          </span>
        )}
      </span>
    ) : (
      <span aria-hidden className="grid size-24 place-items-center rounded-full bg-ink/8 text-muted ring-2 ring-(--group-bg)">
        <UserIcon className="size-10" strokeWidth={1.5} />
      </span>
    )
  ) : (
    <span aria-hidden className={cn("grid size-16 place-items-center rounded-full bg-ink/6 transition-transform duration-150", kind === "plain" ? "text-muted" : "text-ink group-hover:scale-105")}>
      <Plus className="size-7" strokeWidth={2} />
    </span>
  );
  return (
    <div
      data-crew-card="free"
      data-free-kind={kind}
      role={active ? "button" : undefined}
      tabIndex={active ? 0 : undefined}
      onClick={active ? onClick : undefined}
      onKeyDown={active ? keys : undefined}
      aria-haspopup={active ? "dialog" : undefined}
      aria-label={active ? [title, action].filter(Boolean).join(" · ") : undefined}
      data-preview-action={active || undefined}
      className={cn(CARD, "group", active && "cursor-pointer rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)")}
    >
      <NotchedCard tab={<CardTab content={<span className="whitespace-nowrap text-nav text-ink">{t("free")}</span>} />} style={{ aspectRatio: CREW_CARD_ASPECT }} className="w-full" clipClassName={cn(RADIUS, "bg-(--group-bg)")}>
        {/* The dashed edge: the card's own outline incl. the notch (useNotchClip sets the path), drawn 3px wide – the clip keeps 1.5px inside.
            Hover: solid and a touch darker (globals.css [data-free-edge]). */}
        <svg aria-hidden data-card-edge data-free-edge className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible">
          <path fill="none" strokeWidth={3} strokeDasharray="7 6" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="relative flex h-full flex-col items-center justify-center gap-4 p-5 pt-14 text-center">
          {face}
          <span className="flex flex-col gap-1">
            <span className="text-body-lg font-semibold text-ink">{title}</span>
            {/* A small text button – the card itself is the button, this only says what it does. */}
            {action && (
              <span aria-hidden className="inline-flex items-center justify-center gap-1 text-small font-semibold text-ink underline-offset-4 group-hover:underline">
                {action}
                {(kind === "you" || kind === "friend") && <span>→</span>}
              </span>
            )}
          </span>
          {/* The withdraw link stops the card's click (its popover too – portal events bubble through React). */}
          {withdraw && (
            <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
              {withdraw}
            </span>
          )}
        </div>
      </NotchedCard>
    </div>
  );
}

/**
 * The invite AT the free card (CLAUDE.md "Hausseite je Nutzerstatus"): the card turns into the invite – copy the link, share, a QR code, and
 * "Your people" to tick and send (each invite holds the spot INVITE_HOLD_H hours). No side panel; × folds it back into the card.
 */
function InlineInvite({ stay, onClose }: { stay: Stay; onClose: () => void }) {
  const t = useTranslations("house.page.detail.crewRow.invitePanel");
  const tSheet = useTranslations("house.page.detail.openSpotSheet");
  const store = useStore();
  const showToast = useToast();
  const today = useTodayIso();
  const link = useFriendLink(stay);
  const [qr, setQr] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const me = store.currentUserId;
  const people = me && today ? inviteSuggestions(store, me, stay, today).people : [];
  const room = inviteRoom(stay, store.joinRequests, stay.id);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < room ? [...p, id] : p));
  const send = () => {
    let sent = 0;
    for (const id of picked) {
      const result = store.inviteToStay(stay.id, id);
      if (result === "sent") sent += 1;
      else if (result === "limit") showToast(tSheet("limit", { count: INVITE_POLICY.inviteNonConnectionsPerDay }));
    }
    if (sent > 0) showToast(tSheet("invited", { hours: INVITE_HOLD_H }));
    setPicked([]);
    if (sent > 0) onClose();
  };
  const pill = "inline-flex h-8 items-center gap-1.5 rounded-full border border-(--line) px-3 text-small font-semibold text-ink transition-colors hover:border-ink/40";
  return (
    <div data-crew-card="invite-open" className={cn(CARD, RADIUS, "flex flex-col gap-3 overflow-y-auto bg-(--surface) p-4 shadow-(--depth-shadow)")} style={{ aspectRatio: CREW_CARD_ASPECT }}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-body font-semibold text-ink">{t("title")}</p>
        <button type="button" onClick={onClose} aria-label={t("close")} className="grid size-8 shrink-0 place-items-center rounded-full text-ink hover:bg-ink/6">
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void link.copy()} className={pill}>
          <Link2 aria-hidden className="size-3.5" />
          {t("copy")}
        </button>
        {link.canShare && (
          <button type="button" onClick={() => void link.share()} className={pill}>
            <Share aria-hidden className="size-3.5" />
            {t("share")}
          </button>
        )}
        <button type="button" aria-expanded={qr !== null} onClick={() => setQr((q) => (q ? null : link.ensure()))} className={pill}>
          <QrCode aria-hidden className="size-3.5" />
          {t("qr")}
        </button>
      </div>
      {qr && (
        <div className="self-center">
          <SimpuloQR url={qr} size={132} refParam="house-invite" />
        </div>
      )}
      <p className="pt-1 text-small font-semibold text-muted">{t("yourPeople")}</p>
      {people.length === 0 ? (
        <p className="text-small text-muted">{t("noPeople")}</p>
      ) : (
        <ul className="flex flex-col">
          {people.map((u) => {
            const on = picked.includes(u.id);
            return (
              <li key={u.id}>
                <button type="button" aria-pressed={on} onClick={() => toggle(u.id)} className="flex w-full items-center gap-2.5 rounded-xl px-1 py-1.5 text-left hover:bg-ink/4">
                  <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={32} className="size-8 shrink-0 rounded-full" />
                  <span className="min-w-0 flex-1 truncate text-body text-ink">{firstName(u)}</span>
                  <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full border", on ? "border-(--action-bg) bg-(--action-bg) text-(--action-text)" : "border-(--line)")}>
                    {on && <Check className="size-3" strokeWidth={3} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" disabled={picked.length === 0} onClick={send} className="mt-auto h-10 shrink-0 rounded-full bg-(--action-bg) text-nav font-semibold text-(--action-text) transition-colors hover:bg-(--action-hover) disabled:opacity-40">
        {t("send", { count: picked.length })}
      </button>
    </div>
  );
}
