"use client";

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
import { HOUSE_CARD_ASPECT, HOUSE_CARD_VARS } from "@/config/explore";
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
import { OpenSpotSheet } from "./OpenSpotSheet";

/** One card's frame: the row's width, Explore's 4:5. */
const CARD = "w-(--row-card-w) shrink-0";
const RADIUS = "rounded-[clamp(14px,calc(var(--row-card-w)*0.06),22px)]";

export function CrewRow({ stay, crew, onJoin }: { stay: Stay; crew: User[]; /** Opens the page's join sheet – the same as the capsule's button; `friendSlot` adds one empty friend slot (a click on an empty circle). The page says why when it can't. */ onJoin?: (opts?: JoinOpts) => void }) {
  const t = useTranslations("house.page.detail.crewRow");
  const tList = useTranslations("house.page.detail.crewList");
  const store = useStore();
  const showToast = useToast();
  const hydrated = useHydrated();
  const now = useNow();
  const today = useTodayIso();
  const faceOf = useCrewFaceOf(stay);
  const [sheet, setSheet] = useState(false);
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
  const vars = { ...HOUSE_CARD_VARS, "--row-peek-phone": 0.2 } as CSSProperties;

  return (
    // No heading (CLAUDE.md "House-Seite: Kopf nur Chip + Titel") – the row follows the title; its name stays for screen readers.
    <section data-house-crew aria-label={tList("title", { in: inCrew, total: stay.spotsTotal })} className="flex flex-col">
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
              <div key={inv.requestId} data-crew-card="invited" style={{ aspectRatio: HOUSE_CARD_ASPECT }} className={cn(CARD, RADIUS, "flex flex-col items-center justify-center gap-2 border-[1.5px] border-dashed border-line p-5 text-center")}>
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
          {/* All free spots as ONE card (CLAUDE.md "Offene-Plätze-Karte"); a full House has none. */}
          {state !== "hidden" && (
            <OpenSpotsCard
              free={free}
              state={state}
              me={meUser}
              hostName={hostName}
              joinLabel={joinModeOf(stay) === "open" ? t("joinHouse") : t("requestToJoin")}
              onClick={
                state === "member" ? (canInviteMore ? () => setSheet(true) : null)
                : state === "requested" ? (mine?.status === "pending" ? () => setBring(true) : null)
                : state === "visitor" || state === "noSpot" ? (onJoin ?? null)
                : null
              }
              withdraw={
                state === "requested" ? (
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
                ) : null
              }
            />
          )}
        </Shelf>
      </div>
      {sheet && <OpenSpotSheet stay={stay} onClose={() => setSheet(false)} />}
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
  const tab = (
    <CardTab
      content={
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-nav text-ink">
          {isHost ? t("host") : t("crew")}
          {isHost && isVerified(user) && <BadgeCheck aria-label={tList("verified")} className="size-3.5" />}
        </span>
      }
    />
  );
  const card = (
    <NotchedCard tab={tab} style={{ aspectRatio: HOUSE_CARD_ASPECT }} className="w-full" clipClassName={cn(RADIUS, "bg-(--fill)")}>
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
        <span className="truncate text-card-title font-semibold">{name}</span>
        {details.length > 0 && <span className="truncate text-small text-white/85">{details.join(" · ")}</span>}
        {interests.length > 0 && <span className="truncate text-small text-white/85">{interests.join(" · ")}</span>}
      </span>
      <span aria-hidden className="absolute bottom-5 right-5 grid size-8 place-items-center rounded-full bg-white/18 text-white backdrop-blur-sm transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
        <ArrowUpRight className="size-4" />
      </span>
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

/** How the join sheet opens: with one empty friend slot already added (a click on an empty circle). */
export type JoinOpts = { friendSlot?: boolean };

/** How many faces the open card stacks before "+n". */
const STACK_MAX = 4;

/**
 * The open spots as one dashed card the size of the others: stacked faces – your own at 40 % (logged out a silhouette) and an empty circle for
 * each further free spot (at most 4, then "+n") –, "x spots free" / "Your spot?" and a "Request to join" pill. The WHOLE card is the button
 * (role="button", Enter and Space) – it opens the same join sheet as the capsule. The crew: "+ Invite someone" (OpenSpotSheet).
 */
function OpenSpotsCard({ free, state, me, hostName, joinLabel, onClick, withdraw }: { free: number; state: Exclude<OpenSpotCardState, "hidden">; me: User | undefined; hostName: string; joinLabel: string; onClick: ((opts?: JoinOpts) => void) | null; withdraw: ReactNode }) {
  const t = useTranslations("house.page.detail.crewRow");
  // The own face leads the stack for a visitor, someone who asked (with ⏳) and someone without a spot.
  const mode = state === "member" ? "invite" : state === "info" ? "info" : "join";
  const circles = Math.min(free, STACK_MAX);
  const more = free - circles;
  const active = onClick !== null;
  // Every empty circle is its own button (a friend's spot) – the sheet opens with one empty friend slot. Only when a friend fits (2+ spots).
  const circleActive = active && state === "visitor" && free >= 2;
  const keys = (run: () => void) => (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    run();
  };
  const withFriend = () => onClick?.({ friendSlot: true });
  const face = "relative size-14 shrink-0 rounded-full ring-2 ring-(--bg)";
  const emptyCircle = (i: number) =>
    circleActive ? (
      <span
        key={i}
        role="button"
        tabIndex={0}
        aria-label={t("friendSpot")}
        data-tooltip={t("friendSpot")}
        onClick={(e) => {
          e.stopPropagation();
          withFriend();
        }}
        onKeyDown={keys(withFriend)}
        className={cn(face, "group/c -ml-3 grid cursor-pointer place-items-center border-[1.5px] border-dashed border-ink/25 bg-(--bg) text-muted transition-colors duration-150 hover:z-20 hover:border-solid hover:border-ink/40 hover:bg-(--fill) hover:text-ink focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-(--focus-ring)", i === 0 && "ml-0")}
      >
        <Plus aria-hidden className="size-4 opacity-0 transition-opacity group-hover/c:opacity-100 group-focus-visible/c:opacity-100" />
      </span>
    ) : (
      <span key={i} aria-hidden className={cn(face, "-ml-3 border-[1.5px] border-dashed border-ink/25 bg-(--bg)", i === 0 && "ml-0")} />
    );
  const stack = (
    <span className="flex items-center">
      {Array.from({ length: circles }, (_, i) =>
        i === 0 && mode === "join" ? (
          me ? (
            <span key="me" aria-hidden className={cn(face, "z-10")}>
              <span className="block size-14 overflow-hidden rounded-full">
                <PersonPhoto src={me.photos[0]} alt="" name={me.name} size={56} className={cn("size-14", state === "requested" ? "opacity-70" : "opacity-40")} />
              </span>
              {/* Asked: a small ⏳ badge on the own face. */}
              {state === "requested" && (
                <span className="absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full bg-(--surface-elevated) text-ink ring-2 ring-(--bg)">
                  <Hourglass className="size-3.5" strokeWidth={2} />
                </span>
              )}
            </span>
          ) : (
            <span key="me" aria-hidden className={cn(face, "z-10 grid place-items-center bg-ink/8 text-muted")}>
              <UserIcon className="size-7" strokeWidth={1.5} />
            </span>
          )
        ) : (
          emptyCircle(i)
        ),
      )}
      {more > 0 && <span aria-hidden className={cn(face, "-ml-3 grid place-items-center bg-(--fill) text-small font-semibold tabular-nums text-ink")}>+{more}</span>}
    </span>
  );
  const frame = cn(CARD, RADIUS, "group flex flex-col items-center justify-center gap-3 border-[1.5px] border-dashed border-line p-5 text-center");
  const run = () => onClick?.();
  const title = state === "member" ? t("inviteSomeone") : state === "visitor" ? t("yourSpot") : state === "requested" ? t("requested", { host: hostName }) : state === "noSpot" ? t("noSpot") : t("spotsFree", { count: free });
  const line = t("spotsFree", { count: free });
  const action = state === "visitor" ? joinLabel : state === "requested" ? t("bringFriend") : state === "member" ? t("inviteSomeone") : "";
  return (
    <div
      data-crew-card="open"
      role={active ? "button" : undefined}
      tabIndex={active ? 0 : undefined}
      onClick={active ? run : undefined}
      onKeyDown={active ? keys(run) : undefined}
      aria-haspopup={active ? "dialog" : undefined}
      aria-label={active ? `${title} · ${line} · ${action}` : undefined}
      data-preview-action={active || undefined}
      style={{ aspectRatio: HOUSE_CARD_ASPECT }}
      className={cn(frame, active && "cursor-pointer transition-colors duration-150 hover:border-solid hover:border-ink/25 hover:bg-ink/4 focus-visible:border-solid focus-visible:bg-ink/4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)")}
    >
      {mode === "invite" ? (
        <span aria-hidden className="grid size-14 place-items-center rounded-full bg-(--fill) text-ink transition-colors group-hover:bg-ink group-hover:text-inverse">
          <Plus className="size-5" />
        </span>
      ) : (
        stack
      )}
      <span className="flex flex-col gap-0.5">
        <span className="text-body-lg font-semibold text-ink">{title}</span>
        {state !== "info" && state !== "requested" && <span className="text-small text-muted">{line}</span>}
      </span>
      {/* A small text button – the card itself is the button, this only says what it does. */}
      {active && state !== "member" && state !== "noSpot" && <span aria-hidden className="text-small font-semibold text-ink underline-offset-4 group-hover:underline">{action}</span>}
      {/* The withdraw link stops the card's click (its popover too – portal events bubble through React). */}
      {withdraw && (
        <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          {withdraw}
        </span>
      )}
    </div>
  );
}
