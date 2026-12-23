"use client";

// The House page – ONE page per House for host and crew (CLAUDE.md "Nachrichten vs. Aufgaben vs. House-Seite"): /houses/[id]; the role only
// adds actions. The head (a small cover, the title ▾ to switch to another own House, date · place, the role; "Open chat" and ⋯) and two
// columns from 1024px: left (~65 %) Needs you (only when something is open) · Costs · Plan (votes + tasks) · House rules, right (~35 %)
// Crew · Next up · The place. An empty area is one short line with its action. The host's requests open as their own list (a sheet);
// the crew sees only how many are open. ?focus=<area> (or pay/requests/invite/booking/settings) scrolls there or opens its sheet.
import { CrewMixField } from "@/components/stay/CrewMixField";
import { crewMixOf, diverseAllowed } from "@/lib/crewMix";
import { ShareBreakdown } from "@/components/ui/ShareBreakdown";
import { isExternalHouse, priceForMember } from "@/lib/pricing";
import { JOIN_MODES, joinModeOf } from "@/lib/houseModel";
import { openContactSimpulo } from "@/lib/contactSimpulo";
import { PLACES_OWNER } from "@/lib/placesOwner";
import { BedDouble, Check, ChevronDown, CircleCheck, CreditCard, Dices, ListChecks, MessageCircle, Pencil, Plus, UserPlus, Vote, type LucideIcon } from "lucide-react";
import { runAgainHref } from "@/components/create/model";
import { ShareFormatSwitch } from "@/components/formats/ShareFormatSwitch";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useDismiss } from "@/components/explore/Filters";
import { InviteSheet } from "@/components/InviteSheet";
import { useHouseShareSheet } from "@/components/share/HouseShare";
import { SharePrompt } from "@/components/share/SharePrompt";
import { memoryShareable, useShareCards } from "@/components/share/shareCards";
import { GroupPhotoForm, MemoryCard } from "./GroupPhoto";
import { ConfirmSheet } from "@/components/ui/ConfirmSheet";
import { Img } from "@/components/ui/Img";
import { Input, Textarea } from "@/components/ui/Input";
import { MoreMenu, grouped, type MoreMenuItem } from "@/components/ui/MoreMenu";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Sheet } from "@/components/ui/Sheet";
import { useFormat } from "@/i18n/format";
import { hubHref } from "@/lib/houseTasks";
import { heldInvites, useCanInvite } from "@/lib/invites";
import { PAY_DEADLINE_H, SPOTS_LIMITS } from "@/config/policies";
import { crewInOf, crewThreadId, findUser, getCrew, getCrewThread, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { ChatCard, Message, Stay } from "@/lib/types";
import { cn, housePhotos } from "@/lib/utils";
import { areaStatusOf, upcomingOf } from "./AreaPanels";
import { ArcStepPanel } from "./ArcParts";
import { CrewRows, HouseRequests, openRequestsOf, WaitlistRows } from "./HouseManageParts";
import { PlaceStatusLine } from "./HouseBody";
import { houseNeedsOf, type HouseNeed } from "@/lib/houseNeeds";
import { useNow } from "@/lib/useNow";
import { useToast } from "@/components/ui/Toast";
import { PaySheet } from "./PaySheet";

type Role = "host" | "member";
type PollMessage = Message & { card: Extract<ChatCard, { kind: "poll" }> };
/** The page's tiles, in order. */
export const HUB_TILES = ["needs", "next", "crew", "costs", "votes", "rules", "place"] as const;
type Tile = (typeof HUB_TILES)[number];

/** Which tile a ?focus= answers: the tiles by name, the older foci too (pay/booking → Costs, requests/invite → Crew). */
function tileOf(focus: string | null): Tile | null {
  if (!focus) return null;
  if ((HUB_TILES as readonly string[]).includes(focus)) return focus as Tile;
  if (focus === "pay" || focus === "booking" || focus === "money") return "costs";
  if (focus === "requests" || focus === "invite") return "crew";
  if (focus === "plan" || focus === "tasks") return "votes";
  return null;
}

/** The House chat's messages carrying a card of one kind. */
function cardsOf<K extends ChatCard["kind"]>(messages: Message[], kind: K): Array<Message & { card: Extract<ChatCard, { kind: K }> }> {
  return messages.filter((m): m is Message & { card: Extract<ChatCard, { kind: K }> } => m.card?.kind === kind);
}

/** A money amount in the House's currency (plain – what is asked and paid). */
function fmtMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function HouseHub({ stay, role }: { stay: Stay; role: Role }) {
  const t = useTranslations("houseHub");
  const tStatus = useTranslations("houseArea.status");
  const f = useFormat();
  const store = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const isHost = role === "host";
  const focus = params.get("focus") ?? params.get("tab");
  const tile = tileOf(focus);
  const arcStep = params.get("arc");
  const today = new Date().toISOString().slice(0, 10);
  const shareCards = useShareCards();
  const tGroup = useTranslations("groupPhoto");
  const thread = getCrewThread(store, stay.id);
  const chatHref = thread ? `/messages/${crewThreadId(stay.id)}` : "/messages";
  // Old ?tab=chat links go to the House chat in Messages.
  useEffect(() => {
    if (params.get("tab") === "chat") router.replace(chatHref);
  }, [params, chatHref, router]);
  // ?focus=pay opens the pay sheet once, ?focus=settings the settings, ?focus=requests the host's requests.
  const [paying, setPaying] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const focusedOnce = useRef(false);
  useEffect(() => {
    if (focusedOnce.current) return;
    const id = requestAnimationFrame(() => {
      focusedOnce.current = true;
      if (focus === "pay" && !isHost) setPaying(true);
      if (focus === "settings" && isHost) setSettingsOpen(true);
      if (focus === "requests" && isHost) setReviewing(true);
    });
    return () => cancelAnimationFrame(id);
  }, [focus, isHost]);
  // A focused section scrolls into view and lights up for a moment.
  const [lit, setLit] = useState<Tile | null>(null);
  useEffect(() => {
    if (!tile) return;
    const el = document.querySelector<HTMLElement>(`[data-hub-tile="${tile}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    const on = requestAnimationFrame(() => setLit(tile));
    const off = window.setTimeout(() => setLit(null), 1800);
    return () => {
      cancelAnimationFrame(on);
      window.clearTimeout(off);
    };
  }, [tile]);

  const share = useHouseShareSheet(stay);
  const me = findUser(store, store.currentUserId ?? "");
  const muted = thread ? (settingsOf(me).mutedThreads ?? []).includes(thread.id) : false;
  const [confirm, setConfirm] = useState(false);
  const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
  const place = stay.location.area || stay.location.city || stay.city;
  const status = areaStatusOf(stay, today);
  const ownerPlace = PLACES_OWNER ? store.places.find((p) => p.listing && (p.id === stay.simpuloPlaceId || p.id === stay.placeId)) : undefined;
  const menu: MoreMenuItem[] = grouped(
    isHost ? [{ label: t("menu.settings"), onSelect: () => setSettingsOpen(true) }, { label: t("menu.share"), onSelect: share.open }] : [],
    // "Run it again" (CLAUDE.md "Houses als Serien"): the host, once the House has started or ended – the next season.
    isHost && stay.startDate <= today ? [{ label: t("runAgain"), onSelect: () => router.push(runAgainHref(stay.id)) }] : [],
    thread ? [{ label: muted ? t("menu.unmute") : t("menu.mute"), onSelect: () => store.toggleMuteThread(thread.id) }] : [],
    // "Report a problem" (CLAUDE.md "Eigentümer-Onboarding mit Identitätsprüfung"): the crew of a House on an owner's place tells Simpulo.
    !isHost && ownerPlace ? [{ label: t("menu.report"), onSelect: () => openContactSimpulo({ role: "crew", stayId: stay.id, placeId: ownerPlace.id, topic: "place" }) }] : [],
    [{ label: isHost ? t("menu.close") : t("menu.leave"), onSelect: () => setConfirm(true), danger: true }],
  );

  const tileProps = (id: Tile) => ({ id, lit: lit === id });
  return (
    <div data-house-hub className="house-area">
      {share.sheet}
      <div className="page-grid flex flex-col gap-6 pb-16 pt-6">
        {/* The head (CLAUDE.md "Nachrichten vs. Aufgaben vs. House-Seite"): a small cover, the title ▾ (your other Houses), date · place and
            the role; "Open chat" and ⋯ on the right. The status shows only when it says something ("Planning" says nothing). */}
        <header className="flex flex-wrap items-center gap-3">
          <span className="relative size-12 shrink-0 overflow-hidden rounded-2xl bg-(--fill)">{cover && <Img src={cover} alt="" fill sizes="48px" className="object-cover" />}</span>
          <div className="min-w-0 flex-1">
            <HouseSwitcher stay={stay} />
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-muted">
              <span>{[f.stayDates(stay), place].filter(Boolean).join(" · ")}</span>
              <span data-hub-role className="rounded-full bg-(--fill) px-2 py-0.5 text-small font-semibold text-ink">{isHost ? t("roleHost") : t("roleGoing")}</span>
              {status !== "planning" && <span className="rounded-full border border-(--line) px-2 py-0.5 text-small text-ink">{tStatus(status)}</span>}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link href={chatHref} data-hub-chat className="press inline-flex h-10 items-center gap-2 rounded-full bg-(--action-bg) px-4 text-nav font-semibold text-(--action-text) transition-colors hover:bg-(--action-hover)">
              <MessageCircle aria-hidden className="size-4" />
              {t("openChat")}
            </Link>
            <MoreMenu items={menu} label={t("menu.label")} buttonClassName="grid size-10 place-items-center rounded-full border border-(--line) text-ink hover:bg-ink/5" />
          </div>
        </header>
        {arcStep && (
          <div className="max-w-[760px]">
            <ArcStepPanel key={arcStep} stay={stay} stepId={arcStep} />
          </div>
        )}
        {/* The memory group photo (CLAUDE.md "Andenken-Gruppenfoto"): from the last evening on. */}
        {(stay.groupPhoto || today >= stay.endDate) && (
          <section data-hub-memory className="flex max-w-[760px] flex-col gap-3">
            {stay.groupPhoto ? <MemoryCard stay={stay} /> : <p className="text-body text-ink">{tGroup("timeTitle")}</p>}
            <GroupPhotoForm stay={stay} />
            {stay.groupPhoto && memoryShareable(stay) && <SharePrompt kind="memory" id={stay.id} spec={shareCards.memory(stay)} />}
          </section>
        )}
        {/* Two columns from 1024px: left the main column (Needs you · Costs · Plan · House rules), right the side (Crew · Next up · The place). */}
        <div data-hub-columns className="grid items-start gap-(--card-gap) lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] lg:gap-6">
          <div data-hub-main className="flex min-w-0 flex-col gap-(--card-gap)">
            <NeedsTile {...tileProps("needs")} stay={stay} onPay={() => setPaying(true)} onReview={() => setReviewing(true)} />
            <CostsTile {...tileProps("costs")} stay={stay} isHost={isHost} onPay={() => setPaying(true)} />
            <PlanTile {...tileProps("votes")} stay={stay} isHost={isHost} />
            <RulesTile {...tileProps("rules")} stay={stay} isHost={isHost} />
          </div>
          <div data-hub-side className="flex min-w-0 flex-col gap-(--card-gap)">
            <CrewTile {...tileProps("crew")} stay={stay} isHost={isHost} onReview={() => setReviewing(true)} />
            <NextTile {...tileProps("next")} stay={stay} today={today} />
            <PlaceTile {...tileProps("place")} stay={stay} isHost={isHost} />
          </div>
        </div>
      </div>
      <PaySheet stay={stay} open={paying} onClose={() => setPaying(false)} />
      {isHost && <RequestsSheet stay={stay} open={reviewing} onClose={() => setReviewing(false)} />}
      {isHost && (
        <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title={t("menu.settings")}>
          <SettingsBody stay={stay} />
        </Sheet>
      )}
      <ConfirmSheet
        open={confirm}
        title={isHost ? t("settings.closeConfirm") : t("settings.leaveConfirm")}
        description={isHost ? t("settings.closeText") : t("settings.leaveText")}
        confirmLabel={isHost ? t("settings.close") : t("settings.leave")}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          if (isHost) store.closeStay(stay.id);
          else store.leaveStay(stay.id);
          setConfirm(false);
          router.push("/you");
        }}
      />
    </div>
  );
}

/** The host's requests as their own list (a sheet): compact cards, the waitlist below. */
function RequestsSheet({ stay, open, onClose }: { stay: Stay; open: boolean; onClose: () => void }) {
  const t = useTranslations("houseHub.crew");
  const store = useStore();
  const { requests, waitlistRequests } = openRequestsOf(store, stay);
  return (
    <Sheet open={open} onClose={onClose} title={t("requestsTitle", { count: requests.length + waitlistRequests.length })}>
      <div data-hub-requests className="flex flex-col gap-6">
        <HouseRequests stay={stay} />
        <WaitlistRows stay={stay} />
      </div>
    </Sheet>
  );
}

/** The title with ⌄: a small list of one's other Houses (host or in the crew) – a pick opens its page. */
function HouseSwitcher({ stay }: { stay: Stay }) {
  const t = useTranslations("houseHub");
  const store = useStore();
  const me = store.currentUserId;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useDismiss(open, () => setOpen(false), root, button);
  const mine = store.stays.filter((s) => s.id !== stay.id && !s.cancelledAt && s.status !== "draft" && !s.isExample && me && (s.hostId === me || isCrewMember(store, s, me)));
  if (mine.length === 0) return <h1 className="text-h3 text-ink">{stay.title}</h1>;
  return (
    <div ref={root} className="relative w-fit max-w-full">
      <h1 className="min-w-0">
        <button ref={button} type="button" data-hub-switch aria-expanded={open} aria-haspopup="listbox" onClick={() => setOpen((o) => !o)} className="flex max-w-full items-center gap-1 text-left text-h3 text-ink">
          <span className="min-w-0">{stay.title}</span>
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
        </button>
      </h1>
      {open && (
        <ul role="listbox" aria-label={t("switchLabel")} className="absolute left-0 top-full z-30 mt-2 flex max-h-80 w-72 flex-col overflow-y-auto rounded-2xl bg-(--surface-elevated) p-1.5 shadow-(--shadow-md)">
          {mine.map((s) => (
            <li key={s.id}>
              <Link href={hubHref(s)} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-body text-ink hover:bg-ink/5">
                <span className="relative size-8 shrink-0 overflow-hidden rounded-lg bg-(--fill)">
                  {housePhotos(s, findUser(store, s.hostId))[0] && <Img src={housePhotos(s, findUser(store, s.hostId))[0]} alt="" fill sizes="32px" className="object-cover" />}
                </span>
                <span className="min-w-0 truncate">{s.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One section: the card tone, no edge, the title and an optional action on the right; lit up when focused. Height from its content. */
function TileBox({ id, lit, title, action, children, className }: { id: Tile; lit: boolean; title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section data-hub-tile={id} className={cn("flex min-w-0 flex-col gap-3 rounded-(--card-radius) bg-(--group-bg) p-5 outline-2 outline-offset-2 outline-transparent transition-[outline-color] duration-500", lit && "outline-(--text)", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-body font-semibold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** An empty area: one short line and its action – never a big empty box. */
function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <p className="min-w-0 flex-1 text-body text-muted">{text}</p>
      {action}
    </div>
  );
}

function SmallAction({ onClick, children, on }: { onClick: () => void; children: ReactNode; on?: boolean }) {
  return (
    <PanelCapsule on={on} onClick={onClick} className="h-8 shrink-0 px-3 text-small">
      {children}
    </PanelCapsule>
  );
}

// ── Needs you ────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** What this House needs from you (lib/houseNeeds.ts, the same list as the Houses tab badge) – only when something is open. */
function NeedsTile({ id, lit, stay, onPay, onReview }: { id: Tile; lit: boolean; stay: Stay; onPay: () => void; onReview: () => void }) {
  const t = useTranslations("houseHub.overview");
  const store = useStore();
  const router = useRouter();
  const now = useNow();
  const needs = now === null ? [] : houseNeedsOf(store, stay, store.currentUserId, now);
  if (needs.length === 0) return null;
  const jump = (tile: Tile) => document.querySelector<HTMLElement>(`[data-hub-tile="${tile}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  const chat = () => router.push(`/messages/${crewThreadId(stay.id)}`);
  const row = (n: HouseNeed): { icon: LucideIcon; text: string; action: string; onClick: () => void } => {
    switch (n.kind) {
      case "pay":
        return { icon: CreditCard, text: t("payDue", { amount: fmtMoney(n.amount, n.currency) }), action: t("pay"), onClick: onPay };
      case "requests":
        return { icon: UserPlus, text: t("requests", { count: n.count }), action: t("review"), onClick: onReview };
      case "confirmPaid":
        return { icon: CircleCheck, text: t("confirmPaid", { count: n.count }), action: t("review"), onClick: () => jump("costs") };
      case "lottery":
        return { icon: Dices, text: t("lottery"), action: t("draw"), onClick: chat };
      case "roomPick":
        return { icon: BedDouble, text: t("roomPick"), action: t("pick"), onClick: chat };
      case "vote":
        return { icon: Vote, text: t("vote", { question: n.question }), action: t("voteAction"), onClick: () => jump("votes") };
      case "task":
        return { icon: ListChecks, text: t("task", { title: n.title }), action: t("open"), onClick: () => jump("votes") };
    }
  };
  return (
    <TileBox id={id} lit={lit} title={t("openTitle")}>
      <ul className="flex flex-col gap-2">
        {needs.map((n) => {
          const r = row(n);
          return (
            <li key={n.key} data-hub-open={n.kind} className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-(--raised-plain) text-ink">
                <r.icon aria-hidden className="size-4" strokeWidth={1.9} />
              </span>
              <span className="min-w-0 flex-1 text-body text-ink">{r.text}</span>
              <SmallAction on onClick={r.onClick}>
                {r.action}
              </SmallAction>
            </li>
          );
        })}
      </ul>
    </TileBox>
  );
}

// ── Next up ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function NextTile({ id, lit, stay, today }: { id: Tile; lit: boolean; stay: Stay; today: string }) {
  const t = useTranslations("houseHub.overview");
  const tNext = useTranslations("houseArea.next");
  const fmt = useFormatter();
  const upcoming = upcomingOf(stay, today).slice(0, 4);
  return (
    <TileBox id={id} lit={lit} title={t("nextTitle")}>
      {upcoming.length === 0 ? (
        <Empty text={tNext("none")} />
      ) : (
        <ul className="flex flex-col gap-1.5">
          {upcoming.map((e) => (
            <li key={e.key} className="flex items-baseline gap-3">
              <span className="w-24 shrink-0 text-small text-muted">{fmt.dateTime(new Date(`${e.date}T12:00:00Z`), { weekday: "short", day: "numeric", month: "short" })}</span>
              <span className="min-w-0 text-body text-ink">{e.kind === "in" ? tNext("in") : e.kind === "out" ? tNext("out") : e.title}{e.time ? ` · ${e.time}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </TileBox>
  );
}

// ── Crew ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** "Crew · x of y": the faces, free spots as +, Invite and Share; the host's requests open their own list, the crew sees how many are open. */
function CrewTile({ id, lit, stay, isHost, onReview }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean; onReview: () => void }) {
  const t = useTranslations("houseHub.crew");
  const store = useStore();
  const canInvite = useCanInvite(stay.id);
  const [inviting, setInviting] = useState(false);
  const [all, setAll] = useState(false);
  const crew = getCrew(store, stay);
  const inCount = crewInOf(store, stay);
  const free = Math.max(0, stay.spotsTotal - inCount);
  const { requests, waitlistRequests } = openRequestsOf(store, stay);
  const open = requests.length + waitlistRequests.length;
  const share = useHouseShareSheet(stay);
  const showToast = useToast();
  const now = useNow();
  // Only before move-in; a removed spot is always a FREE one (never the crew's, never one held by an invite).
  const editable = isHost && now !== null && stay.startDate > new Date(now).toISOString().slice(0, 10);
  const taken = inCount + heldInvites(store.joinRequests, stay.id).length;
  const canAdd = editable && stay.spotsTotal < SPOTS_LIMITS.max;
  const canRemove = editable && stay.spotsTotal > Math.max(SPOTS_LIMITS.min, taken);
  const changeSpots = (delta: 1 | -1) => {
    store.changeSpots(stay.id, delta);
    showToast(t("spotsChanged"));
  };
  return (
    <TileBox id={id} lit={lit} title={t("crewOf", { in: inCount, total: stay.spotsTotal })}>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" data-hub-crew-all onClick={() => setAll(true)} className="flex flex-wrap items-center gap-1.5" aria-label={t("seeAll")}>
          {crew.slice(0, 8).map((u) => (
            <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={36} className="size-9 shrink-0 rounded-full" />
          ))}
        </button>
        {Array.from({ length: Math.min(free, 4) }, (_, i) =>
          canInvite ? (
            <button key={`free-${i}`} type="button" onClick={() => setInviting(true)} aria-label={t("invite")} className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-ink/30 text-muted hover:border-ink/60 hover:text-ink">
              <Plus aria-hidden className="size-3.5" />
            </button>
          ) : (
            <span key={`free-${i}`} aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-ink/25 text-muted">
              <Plus className="size-3.5" />
            </span>
          ),
        )}
      </div>
      <p className="text-small text-muted">{free > 0 ? t("spotsLeft", { count: free }) : t("full")}</p>
      {(canInvite || free > 0 || canAdd) && (
        <div className="flex flex-wrap gap-2">
          {canInvite && <SmallAction onClick={() => setInviting(true)}>{t("invite")}</SmallAction>}
          {free > 0 && <SmallAction onClick={share.open}>{t("fillShare")}</SmallAction>}
          {/* The host changes the spots one free spot at a time (CLAUDE.md "House-Seite: freie Plätze als Einzelkarten"): the price per
              person follows (getHousePrice), the crew chat gets a card with it. */}
          {canAdd && <SmallAction onClick={() => changeSpots(1)}>{t("addSpot")}</SmallAction>}
          {canRemove && <SmallAction onClick={() => changeSpots(-1)}>{t("removeSpot")}</SmallAction>}
        </div>
      )}
      {open > 0 &&
        (isHost ? (
          <button type="button" data-hub-requests-open onClick={onReview} className="flex items-center justify-between gap-3 rounded-2xl bg-(--raised-plain) px-3 py-2.5 text-left hover:bg-ink/5">
            <span className="text-body font-semibold text-ink">{t("requestsCount", { count: open })}</span>
            <span className="text-small font-semibold text-ink">{t("review")} ›</span>
          </button>
        ) : (
          <p data-hub-requests-info className="text-small text-muted">{t("requestsOpen", { count: open })}</p>
        ))}
      {share.sheet}
      <Sheet open={all} onClose={() => setAll(false)} title={t("crewOf", { in: inCount, total: stay.spotsTotal })}>
        <CrewRows stay={stay} manage={isHost} />
        {isHost && <WaitlistRows stay={stay} />}
      </Sheet>
      {canInvite && <InviteSheet stay={stay} open={inviting} onClose={() => setInviting(false)} />}
    </TileBox>
  );
}

// ── Costs ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Costs (CLAUDE.md "Costs statt Money"): your share and its status, "x of y paid" – opens to the people; the host asks for shares. */
function CostsTile({ id, lit, stay, isHost, onPay }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean; onPay: () => void }) {
  const t = useTranslations("houseHub.costs");
  const store = useStore();
  const me = store.currentUserId;
  const [asking, setAsking] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const payments = store.payments.filter((p) => p.stayId === stay.id && p.status !== "refunded");
  const paid = payments.filter((p) => p.status === "paid").length;
  const mine = payments.find((p) => p.userId === me);
  const total = stay.totalPrice ?? (stay.pricePerPerson ? stay.pricePerPerson * stay.spotsTotal : null);
  const share = mine?.share ?? (total ? Math.round(total / Math.max(1, stay.spotsTotal)) : null);
  const people = payments.map((p) => ({ p, u: findUser(store, p.userId) }));
  const ask = isHost ? <SmallAction onClick={() => setAsking(true)}>{t("ask")}</SmallAction> : undefined;
  return (
    <TileBox id={id} lit={lit} title={t("title")} action={share !== null || payments.length > 0 ? ask : undefined}>
      {share === null && payments.length === 0 ? (
        <Empty text={t("none")} action={ask} />
      ) : (
        <>
          {share !== null && (
            // Your share as one end price; the rent share · Simpulo service folded under "What's included" (the host pays no service).
            <ShareBreakdown rentShare={share} service={mine ? mine.fee : priceForMember(stay, isHost ? me : null, share).service} currency={stay.currency} inViewerCurrency />
          )}
          {mine && (
            <div data-hub-my-share className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-1 text-small text-muted">{mine.status === "paid" ? t("paid") : mine.claimedPaidAt ? t("waitingHost") : t("open")}</span>
              {mine.status === "pending" && !mine.claimedPaidAt && !isHost && (
                <>
                  <SmallAction on onClick={onPay}>
                    {t("pay")}
                  </SmallAction>
                  <SmallAction onClick={() => store.claimSharePaid(mine.id)}>{t("markPaid")}</SmallAction>
                </>
              )}
            </div>
          )}
          {payments.length > 0 && (
            <div className="flex flex-col gap-2">
              <button type="button" aria-expanded={listOpen} onClick={() => setListOpen((o) => !o)} className="flex items-center justify-between gap-3 text-left text-small font-semibold text-ink">
                {t("paidOf", { paid, total: payments.length })}
                <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform", listOpen && "rotate-180")} />
              </button>
              {listOpen && (
                <ul className="flex flex-col gap-1.5">
                  {people.map(({ p, u }) => (
                    <li key={p.id} className="flex items-center gap-2 text-small">
                      <PersonPhoto src={u?.photos[0]} alt="" name={u?.name} size={24} className="size-6 shrink-0 rounded-full" />
                      <span className="min-w-0 flex-1 text-ink">{p.userId === me ? t("you") : (u?.name.split(" ")[0] ?? "")}</span>
                      {p.status === "paid" ? (
                        <span className="text-muted">{t("paidShort")}</span>
                      ) : isHost && p.claimedPaidAt ? (
                        <SmallAction on onClick={() => store.confirmSharePaid(p.id)}>
                          {t("confirm")}
                        </SmallAction>
                      ) : (
                        <span className="text-muted">{p.claimedPaidAt ? t("marked") : t("openShort")}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
      {isHost && (
        <Sheet open={asking} onClose={() => setAsking(false)} title={t("ask")}>
          <RequestMoneyForm stay={stay} />
        </Sheet>
      )}
    </TileBox>
  );
}

// ── Plan: votes and tasks ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Plan (CLAUDE.md "Nachrichten vs. Aufgaben vs. House-Seite"): the votes and the tasks in one place, each with its section; "+ Propose". */
function PlanTile({ id, lit, stay, isHost }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean }) {
  const t = useTranslations("houseHub.plan");
  const store = useStore();
  const me = store.currentUserId ?? "";
  const thread = getCrewThread(store, stay.id);
  const [proposing, setProposing] = useState(false);
  const nowIso = new Date().toISOString();
  const polls = (cardsOf(thread?.messages ?? [], "poll") as PollMessage[]).toSorted((a, b) => Number(Boolean(a.card.deadline && a.card.deadline < nowIso)) - Number(Boolean(b.card.deadline && b.card.deadline < nowIso)));
  // The crew may start votes too – unless the host keeps them (Settings).
  const canVote = Boolean(thread) && (isHost || (stay.votesBy ?? "all") === "all");
  const vote = (m: PollMessage, optionId: string) => {
    if (!thread) return;
    const options = m.card.options.map((o) => {
      const has = o.votes.includes(me);
      if (o.id === optionId) return { ...o, votes: has ? o.votes.filter((v) => v !== me) : [...o.votes, me] };
      return m.card.multi ? o : { ...o, votes: o.votes.filter((v) => v !== me) };
    });
    store.updateChatCard(thread.id, m.id, { ...m.card, options });
  };
  return (
    <TileBox id={id} lit={lit} title={t("plan")} action={canVote ? <SmallAction onClick={() => setProposing(true)}>{t("propose")}</SmallAction> : undefined}>
      <section data-hub-votes className="flex flex-col gap-2">
        <h3 className="text-small font-semibold text-muted">{t("votes")}</h3>
        {polls.length === 0 ? (
          <p className="text-body text-muted">{canVote ? t("noVotesYet") : t("hostStartsVotes")}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {polls.slice(0, 3).map((m) => {
              const closed = Boolean(m.card.deadline && m.card.deadline < nowIso);
              const top = Math.max(...m.card.options.map((o) => o.votes.length));
              return (
                <li key={m.id} data-hub-poll={m.id} className="flex flex-col gap-2">
                  <p className="text-body text-ink">{m.card.question}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {m.card.options.map((o) => (
                      <PanelCapsule key={o.id} on={o.votes.includes(me)} disabled={closed} onClick={() => vote(m, o.id)} className={cn("h-8 px-3 text-small", top > 0 && o.votes.length === top && "font-semibold")}>
                        {o.label} · {o.votes.length}
                      </PanelCapsule>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section data-hub-tile-tasks className="flex flex-col gap-2 pt-2">
        <h3 className="text-small font-semibold text-muted">{t("tasks")}</h3>
        <TaskList stay={stay} />
      </section>
      {thread && (
        <Sheet open={proposing} onClose={() => setProposing(false)} title={t("propose")}>
          <NewPollForm threadId={thread.id} onSent={() => setProposing(false)} />
        </Sheet>
      )}
    </TileBox>
  );
}

// ── House rules ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The rules as capsules; the host edits them (✎), the crew suggests a change – it becomes a vote in the House chat. */
function RulesTile({ id, lit, stay, isHost }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean }) {
  const t = useTranslations("houseHub.plan");
  const store = useStore();
  const thread = getCrewThread(store, stay.id);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const rules = (stay.houseRules ?? []).map((r) => r.trim()).filter(Boolean);
  const open = () => {
    setText(isHost ? rules.join("\n") : "");
    setEditing(true);
  };
  const action =
    isHost || thread ? (
      <SmallAction onClick={open}>
        {isHost ? (
          <span className="inline-flex items-center gap-1.5">
            <Pencil aria-hidden className="size-3.5" />
            {t("editRules")}
          </span>
        ) : (
          t("suggest")
        )}
      </SmallAction>
    ) : undefined;
  const save = () => {
    if (isHost) store.patchHouse(stay.id, { houseRules: text.split("\n").map((r) => r.trim()).filter(Boolean) });
    else if (thread && text.trim()) store.sendChatCard(thread.id, { kind: "poll", question: t("suggestQuestion", { rule: text.trim() }), options: [{ id: "o0", label: t("yes"), votes: [] }, { id: "o1", label: t("no"), votes: [] }], multi: false });
    setEditing(false);
  };
  return (
    <TileBox id={id} lit={lit} title={t("rules")} action={rules.length > 0 ? action : undefined}>
      {rules.length === 0 ? (
        <Empty text={isHost ? t("noRulesHost") : t("noRules")} action={action} />
      ) : (
        <ul className="flex flex-wrap gap-2">
          {rules.map((r, i) => (
            <li key={`${stay.id}-${i}`} className="rounded-full bg-(--raised-plain) px-3.5 py-1.5 text-nav text-ink">
              {r}
            </li>
          ))}
        </ul>
      )}
      <Sheet open={editing} onClose={() => setEditing(false)} title={isHost ? t("editRules") : t("suggest")}>
        <div data-hub-rules className="flex flex-col gap-3">
          {!isHost && <p className="text-small text-muted">{t("suggestHint")}</p>}
          <Textarea rows={isHost ? 6 : 3} value={text} onChange={(e) => setText(e.target.value)} placeholder={isHost ? t("rulesHint") : t("suggestPlaceholder")} aria-label={t("rules")} />
          <PanelCapsule on disabled={!isHost && !text.trim()} onClick={save} className="w-fit">
            {isHost ? t("save") : t("suggestSend")}
          </PanelCapsule>
        </div>
      </Sheet>
    </TileBox>
  );
}

// ── The place ────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The place: the platform's icon + status, the link ↗ (this page is the crew's only) and the check-in – or "none yet"; the host edits. */
function PlaceTile({ id, lit, stay, isHost }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean }) {
  const t = useTranslations("houseHub.place");
  const store = useStore();
  const [editing, setEditing] = useState(false);
  const link = stay.listing?.url ?? stay.accommodationLink ?? stay.placeChoice?.url;
  const placeObj = store.places.find((p) => p.id === (stay.simpuloPlaceId ?? stay.placeId));
  const practical = stay.practical ?? {};
  const [address, setAddress] = useState(practical.address ?? "");
  const [checkIn, setCheckIn] = useState(practical.checkIn ?? "");
  const [bring, setBring] = useState(practical.bring ?? "");
  const edit = isHost ? <SmallAction onClick={() => setEditing(true)}>{t("edit")}</SmallAction> : undefined;
  const none = !link && !placeObj;
  return (
    <TileBox id={id} lit={lit} title={t("link")} action={none ? undefined : edit}>
      {none ? (
        <Empty text={isHost ? t("noneHost") : t("noLink")} action={edit} />
      ) : (
        <div className="flex flex-col gap-2">
          <PlaceStatusLine stay={stay} />
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex w-fit items-center gap-1 text-body font-semibold text-ink hover:underline">
              {t("view")} ↗
            </a>
          )}
          {placeObj && !link && (
            <Link href={`/places/${placeObj.id}`} className="inline-flex w-fit items-center gap-1 text-body font-semibold text-ink hover:underline">
              {placeObj.name} ›
            </Link>
          )}
          {(practical.address || practical.checkIn) && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 pt-1 text-small">
              {practical.address && (
                <>
                  <dt className="text-muted">{t("address")}</dt>
                  <dd className="text-ink">{practical.address}</dd>
                </>
              )}
              {practical.checkIn && (
                <>
                  <dt className="text-muted">{t("checkInShort")}</dt>
                  <dd className="text-ink">{practical.checkIn}</dd>
                </>
              )}
            </dl>
          )}
        </div>
      )}
      {isHost && (
        <Sheet open={editing} onClose={() => setEditing(false)} title={t("info")}>
          <div data-hub-practical className="flex flex-col gap-3">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t("address")} aria-label={t("address")} />
            <Input value={checkIn} onChange={(e) => setCheckIn(e.target.value)} placeholder={t("checkIn")} aria-label={t("checkIn")} />
            <Textarea rows={3} value={bring} onChange={(e) => setBring(e.target.value)} placeholder={t("bring")} aria-label={t("bring")} />
            <PanelCapsule
              on
              className="w-fit"
              onClick={() => {
                store.setPractical(stay.id, { address: address.trim() || undefined, checkIn: checkIn.trim() || undefined, bring: bring.trim() || undefined });
                setEditing(false);
              }}
            >
              {t("save")}
            </PanelCapsule>
          </div>
        </Sheet>
      )}
    </TileBox>
  );
}

// ── Settings (host, in a sheet from ⋯) ───────────────────────────────────────────────────────────────────────────────────────

function SettingsBody({ stay }: { stay: Stay }) {
  const t = useTranslations("houseHub.settings");
  const store = useStore();
  const [title, setTitle] = useState(stay.title);
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h3 className="text-small font-semibold text-ink">{t("titleLabel")}</h3>
        <div className="flex items-center gap-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} aria-label={t("titleLabel")} />
          <PanelCapsule on disabled={!title.trim() || title.trim() === stay.title} onClick={() => store.patchHouse(stay.id, { title })}>
            {t("save")}
          </PanelCapsule>
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-small font-semibold text-ink">{t("join")}</h3>
        <div className="flex flex-wrap gap-2">
          {JOIN_MODES.map((mode) => (
            <PanelCapsule key={mode} on={joinModeOf(stay) === mode} onClick={() => store.patchHouse(stay.id, { joinMode: mode })}>
              {t(`joinMode.${mode}`)}
            </PanelCapsule>
          ))}
        </div>
      </section>
      {/* The crew mix (CLAUDE.md "Crew-Mix als Host-Einstellung"): the same field as Start a House. */}
      <CrewMixField
        value={crewMixOf(stay)}
        diverse={diverseAllowed(stay)}
        hostGender={store.users.find((u) => u.id === stay.hostId)?.gender}
        onChange={(mix, diverse) => store.patchHouse(stay.id, { genderMix: mix, genderMixDiverse: diverse, who: mix === "women" ? "women" : "mixed", audience: mix === "women" ? "women" : null })}
      />
      <section className="flex flex-col gap-2">
        <h3 className="text-small font-semibold text-ink">{t("votesBy")}</h3>
        <div className="flex flex-wrap gap-2">
          {(["host", "all"] as const).map((who) => (
            <PanelCapsule key={who} on={(stay.votesBy ?? "all") === who} onClick={() => store.patchHouse(stay.id, { votesBy: who })}>
              {t(`votesByOption.${who}`)}
            </PanelCapsule>
          ))}
        </div>
      </section>
      {/* An outside House's listing link (CLAUDE.md "Externe Houses – ein Bild, Link-Sichtbarkeit"): the crew only (default) or everyone. */}
      {isExternalHouse(stay) && (
        <section className="flex flex-col gap-2">
          <h3 className="text-small font-semibold text-ink">{t("linkVisibility")}</h3>
          <div role="radiogroup" aria-label={t("linkVisibility")} className="flex flex-wrap gap-2">
            {(["members", "public"] as const).map((v) => (
              <PanelCapsule key={v} role="radio" aria-checked={(stay.linkVisibility ?? "members") === v} on={(stay.linkVisibility ?? "members") === v} onClick={() => store.patchHouse(stay.id, { linkVisibility: v })}>
                {t(`linkVisibilityOption.${v}`)}
              </PanelCapsule>
            ))}
          </div>
          <p className="text-small text-muted">{t("linkVisibilityHint")}</p>
        </section>
      )}
      <ShareFormatSwitch stay={stay} />
    </div>
  );
}

// ── Forms ──

/** The host asks for money: an amount per person or for everyone together, and when it's due – a payment card in the House chat. */
function RequestMoneyForm({ stay }: { stay: Stay }) {
  const t = useTranslations("houseHub.money");
  const store = useStore();
  const [amount, setAmount] = useState("");
  const [per, setPer] = useState<"person" | "total">("person");
  const [sent, setSent] = useState(false);
  const guests = Math.max(1, crewInOf(store, stay) - 1);
  const value = Number(amount.replace(",", "."));
  const perPerson = per === "person" ? value : value / guests;
  const ok = value > 0;
  const send = () => {
    if (!ok) return;
    // "Request shares" (CLAUDE.md "Beitreten und Bezahlen getrennt"): every member owes theirs from now – PAY_DEADLINE_H hours, the rent card in the chat.
    store.requestShares(stay.id, Math.round(perPerson));
    setAmount("");
    setSent(true);
  };
  return (
    <div data-hub-request-money className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => { setAmount(e.target.value); setSent(false); }} placeholder={t("amount", { currency: stay.currency })} aria-label={t("amount", { currency: stay.currency })} className="w-40" />
        <PanelCapsule on={per === "person"} onClick={() => setPer("person")}>
          {t("perPerson")}
        </PanelCapsule>
        <PanelCapsule on={per === "total"} onClick={() => setPer("total")}>
          {t("total")}
        </PanelCapsule>
      </div>
      <p className="text-small text-muted">{t("deadlineNote", { hours: PAY_DEADLINE_H })}</p>
      {per === "total" && value > 0 && <p className="text-small text-muted">{t("eachPays", { amount: fmtMoney(Math.round(perPerson), stay.currency), count: guests })}</p>}
      <div className="flex items-center gap-3">
        <PanelCapsule on disabled={!ok} onClick={send}>
          {t("send")}
        </PanelCapsule>
        {sent && <span className="text-small text-muted">{t("sent")}</span>}
      </div>
    </div>
  );
}

/** A new vote: the question, and Yes / No – or own options (one per line). Sent as a poll card into the House chat. */
function NewPollForm({ threadId, onSent }: { threadId: string; onSent?: () => void }) {
  const t = useTranslations("houseHub.plan");
  const store = useStore();
  const [question, setQuestion] = useState("");
  const [own, setOwn] = useState(false);
  const [options, setOptions] = useState("");
  const labels = own ? options.split("\n").map((o) => o.trim()).filter(Boolean).slice(0, 6) : [t("yes"), t("no")];
  const ok = question.trim() !== "" && labels.length >= 2;
  const send = () => {
    if (!ok) return;
    store.sendChatCard(threadId, { kind: "poll", question: question.trim(), options: labels.map((label, i) => ({ id: `o${i}`, label, votes: [] })), multi: false });
    setQuestion("");
    setOptions("");
    onSent?.();
  };
  return (
    <div data-hub-new-poll className="flex flex-col gap-2">
      <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={t("question")} aria-label={t("question")} />
      <div className="flex flex-wrap items-center gap-2">
        <PanelCapsule on={!own} onClick={() => setOwn(false)}>
          {t("yesNo")}
        </PanelCapsule>
        <PanelCapsule on={own} onClick={() => setOwn(true)}>
          {t("ownOptions")}
        </PanelCapsule>
        <PanelCapsule on disabled={!ok} onClick={send} className="ml-auto">
          {t("startVote")}
        </PanelCapsule>
      </div>
      {own && <Textarea rows={3} value={options} onChange={(e) => setOptions(e.target.value)} placeholder={t("optionsHint")} aria-label={t("optionsHint")} />}
    </div>
  );
}

/** The crew's to-dos: add one (a card in the chat too), take it on or give it back, tick it off. */
function TaskList({ stay }: { stay: Stay }) {
  const t = useTranslations("houseHub.plan");
  const store = useStore();
  const me = store.currentUserId;
  const [title, setTitle] = useState("");
  const tasks = stay.tasks ?? [];
  const add = () => {
    if (!title.trim()) return;
    store.addHouseTask(stay.id, title);
    setTitle("");
  };
  return (
    <div data-hub-tasks className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder={t("newTask")} aria-label={t("newTask")} />
        <PanelCapsule on disabled={!title.trim()} onClick={add}>
          {t("add")}
        </PanelCapsule>
      </div>
      {tasks.length === 0 ? (
        <p className="text-body text-muted">{t("noTasksYet")}</p>
      ) : (
        <ul className="flex flex-col">
          {tasks.map((task) => {
            const who = task.assigneeId ? findUser(store, task.assigneeId) : undefined;
            const mine = task.assigneeId === me;
            return (
              <li key={task.id} data-hub-task={task.id} className="flex items-center gap-3 py-2">
                <button type="button" role="checkbox" aria-checked={task.done} aria-label={task.title} onClick={() => store.updateHouseTask(stay.id, task.id, { done: !task.done })} className={cn("grid size-6 shrink-0 place-items-center rounded-md border-2 transition-colors", task.done ? "border-ink bg-ink text-(--text-inverse)" : "border-ink/25 hover:border-ink/50")}>
                  {task.done && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
                </button>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-body text-ink", task.done && "line-through opacity-60")}>{task.title}</span>
                  <span className="block text-small text-muted">{who ? (mine ? t("you") : who.name.split(" ")[0]) : t("nobody")}</span>
                </span>
                {!task.done && (
                  <PanelCapsule onClick={() => store.updateHouseTask(stay.id, task.id, { assigneeId: mine ? null : me })}>{mine ? t("giveBack") : t("takeIt")}</PanelCapsule>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

