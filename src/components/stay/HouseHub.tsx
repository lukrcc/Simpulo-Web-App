"use client";

// The House page – ONE page per House for host and crew, no tabs (CLAUDE.md "House-Verwaltung als Kachel-Seite"): /houses/[id]. A compact
// head (a 48px picture, the title with ⌄ to switch to another own House, "place · dates · N of M in", the badges, "Open chat" and ⋯ with
// Settings · Mute · Leave/Close) and a grid of tiles – 3 columns from 1100px, 1 on phones –, everything at a glance: Needs you · Next up ·
// Crew · Costs · Votes · Tasks · House rules · The place. Host and crew see the same page; the crew may start votes and add tasks, suggest a
// rule change (it becomes a vote); asking for shares, taking requests, removing people and the settings are the host's. An empty tile says one
// sentence and offers its action. ?focus=<tile> (or pay/requests/invite/booking) scrolls to a tile and lights it up; pay opens the pay sheet.
import { CrewMixField } from "@/components/stay/CrewMixField";
import { crewMixOf, diverseAllowed } from "@/lib/crewMix";
import { ShareBreakdown } from "@/components/ui/ShareBreakdown";
import { isExternalHouse, priceForMember } from "@/lib/pricing";
import { JOIN_MODES, joinModeOf } from "@/lib/houseModel";
import { openContactSimpulo } from "@/lib/contactSimpulo";
import { PLACES_OWNER } from "@/lib/placesOwner";
import { Check, ChevronDown, MessageCircle, Plus, RotateCcw } from "lucide-react";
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
import { useCanInvite } from "@/lib/invites";
import { crewInOf, crewThreadId, findUser, getCrew, getCrewThread, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { ChatCard, Message, Stay } from "@/lib/types";
import { cn, housePhotos } from "@/lib/utils";
import { areaStatusOf, upcomingOf } from "./AreaPanels";
import { ArcStepPanel } from "./ArcParts";
import { CrewRows, HouseRequests, openRequestsOf, WaitlistRows } from "./HouseManageParts";
import { PaySheet } from "./PaySheet";

type Role = "host" | "member";
type PollMessage = Message & { card: Extract<ChatCard, { kind: "poll" }> };
/** The page's tiles, in order. */
export const HUB_TILES = ["needs", "next", "crew", "costs", "votes", "tasks", "rules", "place"] as const;
type Tile = (typeof HUB_TILES)[number];

/** Which tile a ?focus= answers: the tiles by name, the older foci too (pay/booking → Costs, requests/invite → Crew). */
function tileOf(focus: string | null): Tile | null {
  if (!focus) return null;
  if ((HUB_TILES as readonly string[]).includes(focus)) return focus as Tile;
  if (focus === "pay" || focus === "booking" || focus === "money") return "costs";
  if (focus === "requests" || focus === "invite") return "crew";
  if (focus === "plan") return "votes";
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
  // ?focus=pay opens the pay sheet once; ?focus=settings the settings.
  const [paying, setPaying] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const focusedOnce = useRef(false);
  useEffect(() => {
    if (focusedOnce.current) return;
    const id = requestAnimationFrame(() => {
      focusedOnce.current = true;
      if (focus === "pay" && !isHost) setPaying(true);
      if (focus === "settings" && isHost) setSettingsOpen(true);
    });
    return () => cancelAnimationFrame(id);
  }, [focus, isHost]);
  // A focused tile scrolls into view and lights up for a moment.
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
  const ownerPlace = PLACES_OWNER ? store.places.find((p) => p.listing && (p.id === stay.simpuloPlaceId || p.id === stay.placeId)) : undefined;
  const menu: MoreMenuItem[] = grouped(
    isHost ? [{ label: t("menu.settings"), onSelect: () => setSettingsOpen(true) }, { label: t("menu.share"), onSelect: share.open }] : [],
    thread ? [{ label: muted ? t("menu.unmute") : t("menu.mute"), onSelect: () => store.toggleMuteThread(thread.id) }] : [],
    // "Report a problem" (CLAUDE.md "Eigentümer-Onboarding mit Identitätsprüfung"): the crew of a House on an owner's place tells Simpulo – it
    // lands in Admin › Anfragen (crew › "A problem with the place"); the team can block the owner and all their places.
    !isHost && ownerPlace ? [{ label: t("menu.report"), onSelect: () => openContactSimpulo({ role: "crew", stayId: stay.id, placeId: ownerPlace.id, topic: "place" }) }] : [],
    [{ label: isHost ? t("menu.close") : t("menu.leave"), onSelect: () => setConfirm(true), danger: true }],
  );

  const tileProps = (id: Tile) => ({ id, lit: lit === id });
  return (
    <div data-house-hub className="house-area">
      {share.sheet}
      <div className="page-grid flex flex-col gap-5 pb-16 pt-6">
        {/* The compact head. */}
        <header className="flex flex-wrap items-center gap-3">
          <span className="relative size-12 shrink-0 overflow-hidden rounded-2xl bg-(--fill)">{cover && <Img src={cover} alt="" fill sizes="48px" className="object-cover" />}</span>
          <div className="min-w-0 flex-1">
            <HouseSwitcher stay={stay} />
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-muted">
              <span className="truncate">{[place, f.stayDates(stay), t("inOf", { in: crewInOf(store, stay), total: stay.spotsTotal })].filter(Boolean).join(" · ")}</span>
              <span data-hub-role className="rounded-full bg-ink px-2 py-0.5 text-small font-semibold text-(--text-inverse)">{isHost ? t("roleHost") : t("roleGoing")}</span>
              <span className="rounded-full border border-(--line) px-2 py-0.5 text-small text-ink">{tStatus(areaStatusOf(stay, today))}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {/* "Run it again" (CLAUDE.md "Houses als Serien"): the host, once the House has started or ended – the next season. */}
            {isHost && stay.startDate <= today && (
              <Link href={runAgainHref(stay.id)} data-run-again title={t("runAgainHint")} className="press inline-flex h-10 items-center gap-2 rounded-full border border-(--line) px-4 text-nav font-semibold text-ink transition-colors hover:bg-ink/5">
                <RotateCcw aria-hidden className="size-4" />
                {t("runAgain")}
              </Link>
            )}
            <Link href={chatHref} data-hub-chat className="press inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-nav font-semibold text-(--text-inverse) transition-opacity hover:opacity-90">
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
        {/* The memory group photo (CLAUDE.md "Andenken-Gruppenfoto"): from the last evening on – take it, confirm it, then the Memory; the
            share prompt once, and only when everyone tagged has confirmed. */}
        {(stay.groupPhoto || today >= stay.endDate) && (
          <section data-hub-memory className="flex max-w-[760px] flex-col gap-3">
            {stay.groupPhoto ? <MemoryCard stay={stay} /> : <p className="text-body text-ink">{tGroup("timeTitle")}</p>}
            <GroupPhotoForm stay={stay} />
            {stay.groupPhoto && memoryShareable(stay) && <SharePrompt kind="memory" id={stay.id} spec={shareCards.memory(stay)} />}
          </section>
        )}
        {/* The tiles – everything at a glance. */}
        <div data-hub-tiles className="grid items-start gap-(--card-gap) split:grid-cols-3">
          <NeedsTile {...tileProps("needs")} stay={stay} isHost={isHost} onPay={() => setPaying(true)} />
          <NextTile {...tileProps("next")} stay={stay} today={today} />
          <CrewTile {...tileProps("crew")} stay={stay} isHost={isHost} />
          <CostsTile {...tileProps("costs")} stay={stay} isHost={isHost} onPay={() => setPaying(true)} />
          <VotesTile {...tileProps("votes")} stay={stay} isHost={isHost} />
          <TasksTile {...tileProps("tasks")} stay={stay} />
          <RulesTile {...tileProps("rules")} stay={stay} isHost={isHost} />
          <PlaceTile {...tileProps("place")} stay={stay} isHost={isHost} />
        </div>
      </div>
      <PaySheet stay={stay} open={paying} onClose={() => setPaying(false)} />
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
  if (mine.length === 0) return <h1 className="truncate text-h3 text-ink">{stay.title}</h1>;
  return (
    <div ref={root} className="relative w-fit max-w-full">
      <h1 className="min-w-0">
        <button ref={button} type="button" data-hub-switch aria-expanded={open} aria-haspopup="listbox" onClick={() => setOpen((o) => !o)} className="flex max-w-full items-center gap-1 text-left text-h3 text-ink">
          <span className="truncate">{stay.title}</span>
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} />
        </button>
      </h1>
      {open && (
        <ul role="listbox" aria-label={t("switchLabel")} className="absolute left-0 top-full z-30 mt-2 flex max-h-80 w-72 flex-col overflow-y-auto rounded-2xl bg-(--surface) p-1.5 shadow-(--shadow-md)">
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

/** One tile: white, no edge, the title and an optional action on the right; lit up when focused. */
function TileBox({ id, lit, title, action, children, className }: { id: Tile; lit: boolean; title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section data-hub-tile={id} className={cn("flex min-w-0 flex-col gap-3 rounded-(--card-radius) bg-(--raised-plain) p-5 outline-2 outline-offset-2 outline-transparent transition-[outline-color] duration-500", lit && "outline-(--accent)", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-body font-semibold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** An empty tile: one sentence and its action. */
function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-body text-muted">{text}</p>
      {action}
    </div>
  );
}

function SmallAction({ onClick, children, on }: { onClick: () => void; children: ReactNode; on?: boolean }) {
  return (
    <PanelCapsule on={on} onClick={onClick} className="h-8 px-3 text-small">
      {children}
    </PanelCapsule>
  );
}

// ── Needs you ────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function NeedsTile({ id, lit, stay, isHost, onPay }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean; onPay: () => void }) {
  const t = useTranslations("houseHub.overview");
  const store = useStore();
  const me = store.currentUserId;
  const thread = getCrewThread(store, stay.id);
  const nowIso = new Date().toISOString();
  const myPayment = store.payments.find((p) => p.stayId === stay.id && p.userId === me && p.status === "pending" && !p.claimedPaidAt);
  const openPolls = cardsOf(thread?.messages ?? [], "poll").filter((m) => (!m.card.deadline || m.card.deadline > nowIso) && !m.card.options.some((o) => me && o.votes.includes(me)));
  const requests = isHost ? openRequestsOf(store, stay).requests.length : 0;
  const toConfirm = isHost ? store.payments.filter((p) => p.stayId === stay.id && p.status === "pending" && p.claimedPaidAt).length : 0;
  const myTasks = (stay.tasks ?? []).filter((x) => !x.done && x.assigneeId === me);
  const jump = (tile: Tile) => document.querySelector<HTMLElement>(`[data-hub-tile="${tile}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  type Item = { key: string; text: string; action: string; onClick: () => void };
  const items: Item[] = [
    ...(myPayment ? [{ key: "pay", text: t("payDue", { amount: fmtMoney(myPayment.total, stay.currency) }), action: t("pay"), onClick: onPay }] : []),
    ...(requests > 0 ? [{ key: "requests", text: t("requests", { count: requests }), action: t("review"), onClick: () => jump("crew") }] : []),
    ...(toConfirm > 0 ? [{ key: "confirm", text: t("confirmPaid", { count: toConfirm }), action: t("review"), onClick: () => jump("costs") }] : []),
    ...openPolls.map((m) => ({ key: m.id, text: t("vote", { question: m.card.question }), action: t("voteAction"), onClick: () => jump("votes") })),
    ...myTasks.map((x) => ({ key: x.id, text: t("task", { title: x.title }), action: t("open"), onClick: () => jump("tasks") })),
  ];
  return (
    <TileBox id={id} lit={lit} title={t("openTitle")}>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-body text-muted">
          <Check aria-hidden className="size-4 text-ink" />
          {t("allSet")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.slice(0, 5).map((item) => (
            <li key={item.key} data-hub-open={item.key} className="flex items-center gap-3">
              <span className="min-w-0 flex-1 text-body text-ink">{item.text}</span>
              <SmallAction on onClick={item.onClick}>
                {item.action}
              </SmallAction>
            </li>
          ))}
        </ul>
      )}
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
              <span className="min-w-0 truncate text-body text-ink">{e.kind === "in" ? tNext("in") : e.kind === "out" ? tNext("out") : e.title}{e.time ? ` · ${e.time}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </TileBox>
  );
}

// ── Crew ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function CrewTile({ id, lit, stay, isHost }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean }) {
  const t = useTranslations("houseHub.crew");
  const store = useStore();
  const canInvite = useCanInvite(stay.id);
  const [inviting, setInviting] = useState(false);
  const [all, setAll] = useState(false);
  const crew = getCrew(store, stay);
  const free = Math.max(0, stay.spotsTotal - crewInOf(store, stay));
  const requests = isHost ? openRequestsOf(store, stay).requests.length : 0;
  const inCount = crewInOf(store, stay);
  // "Fill your spots" (CLAUDE.md "Marketing-Maschine"): host and members, while spots are free – progress and the share sheet (every link
  // carries ?ref={you}&src={channel}, later the creator code).
  const share = useHouseShareSheet(stay);
  return (
    <TileBox
      id={id}
      lit={lit}
      title={t("members", { count: crew.length })}
      action={canInvite ? <SmallAction onClick={() => setInviting(true)}>{t("invite")}</SmallAction> : undefined}
    >
      <button type="button" data-hub-crew-all onClick={() => setAll(true)} className="flex items-center gap-1.5 self-start" aria-label={t("seeAll")}>
        {crew.slice(0, 8).map((u) => (
          <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={36} className="size-9 rounded-full" />
        ))}
        {Array.from({ length: Math.min(free, 4) }, (_, i) => (
          <span key={`free-${i}`} aria-hidden className="grid size-9 place-items-center rounded-full border border-dashed border-ink/25 text-muted">
            <Plus className="size-3.5" />
          </span>
        ))}
      </button>
      <p className="text-small text-muted">{free > 0 ? t("spotsLeft", { count: free }) : t("full")}</p>
      {free > 0 && canInvite && (
        <div data-fill-spots className="flex flex-col gap-2 rounded-2xl bg-(--group-bg) p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-body font-semibold text-ink">{t("fill")}</span>
            <SmallAction onClick={share.open}>{t("fillShare")}</SmallAction>
          </div>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={stay.spotsTotal} aria-valuenow={inCount} aria-label={t("fillProgress", { in: inCount, total: stay.spotsTotal })} className="h-1.5 overflow-hidden rounded-full bg-ink/10">
            <div className="h-full rounded-full bg-ink" style={{ width: `${Math.round((inCount / Math.max(1, stay.spotsTotal)) * 100)}%` }} />
          </div>
          <span className="text-small text-muted">{t("fillProgress", { in: inCount, total: stay.spotsTotal })}</span>
          {share.sheet}
        </div>
      )}
      {isHost && requests > 0 && (
        <div data-hub-requests className="border-t border-(--line) pt-3">
          <p className="mb-2 text-small font-semibold text-ink">{t("requestsCount", { count: requests })}</p>
          <HouseRequests stay={stay} />
        </div>
      )}
      <Sheet open={all} onClose={() => setAll(false)} title={t("members", { count: crew.length })}>
        <CrewRows stay={stay} manage={isHost} />
        {isHost && <WaitlistRows stay={stay} />}
      </Sheet>
      {canInvite && <InviteSheet stay={stay} open={inviting} onClose={() => setInviting(false)} />}
    </TileBox>
  );
}

// ── Costs ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Costs (CLAUDE.md "Costs statt Money"): the place's total, your share as one end price ("What's included" folds the Simpulo service), who paid. Hosts earn nothing here. */
function CostsTile({ id, lit, stay, isHost, onPay }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean; onPay: () => void }) {
  const t = useTranslations("houseHub.costs");
  const store = useStore();
  const me = store.currentUserId;
  const [asking, setAsking] = useState(false);
  const payments = store.payments.filter((p) => p.stayId === stay.id && p.status !== "refunded");
  const paid = payments.filter((p) => p.status === "paid").length;
  const mine = payments.find((p) => p.userId === me);
  const total = stay.totalPrice ?? (stay.pricePerPerson ? stay.pricePerPerson * stay.spotsTotal : null);
  const share = mine?.share ?? (total ? Math.round(total / Math.max(1, stay.spotsTotal)) : null);
  const people = payments.map((p) => ({ p, u: findUser(store, p.userId) }));
  return (
    <TileBox id={id} lit={lit} title={t("title")} action={isHost ? <SmallAction onClick={() => setAsking(true)}>{t("ask")}</SmallAction> : undefined}>
      {total === null && payments.length === 0 ? (
        <Empty text={t("none")} action={isHost ? <SmallAction on onClick={() => setAsking(true)}>{t("ask")}</SmallAction> : undefined} />
      ) : (
        <>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-body">
            {total !== null && (
              <>
                <dt className="text-muted">{t("placeTotal")}</dt>
                <dd className="text-right text-ink">{fmtMoney(total, stay.currency)}</dd>
              </>
            )}
          </dl>
          {share !== null && (
            // Your share as one end price; rent share · Simpulo service folded under "What's included" (the host pays no service).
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
            <div className="border-t border-(--line) pt-3">
              <p className="mb-2 text-small font-semibold text-ink">{t("paidOf", { paid, total: payments.length })}</p>
              <ul className="flex flex-col gap-1.5">
                {people.slice(0, 6).map(({ p, u }) => (
                  <li key={p.id} className="flex items-center gap-2 text-small">
                    <PersonPhoto src={u?.photos[0]} alt="" name={u?.name} size={24} className="size-6 rounded-full" />
                    <span className="min-w-0 flex-1 truncate text-ink">{p.userId === me ? t("you") : (u?.name.split(" ")[0] ?? "")}</span>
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

// ── Votes ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function VotesTile({ id, lit, stay, isHost }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean }) {
  const t = useTranslations("houseHub.plan");
  const store = useStore();
  const me = store.currentUserId ?? "";
  const thread = getCrewThread(store, stay.id);
  const [proposing, setProposing] = useState(false);
  const nowIso = new Date().toISOString();
  const polls = (cardsOf(thread?.messages ?? [], "poll") as PollMessage[]).toSorted((a, b) => Number(Boolean(a.card.deadline && a.card.deadline < nowIso)) - Number(Boolean(b.card.deadline && b.card.deadline < nowIso)));
  // The crew may start votes too – unless the host keeps them (Settings).
  const canVote = Boolean(thread) && (isHost || (stay.votesBy ?? "all") === "all");
  const propose = canVote ? <SmallAction onClick={() => setProposing(true)}>{t("propose")}</SmallAction> : undefined;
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
    <TileBox id={id} lit={lit} title={t("votes")} action={polls.length > 0 ? propose : undefined}>
      {polls.length === 0 ? (
        <Empty text={canVote ? t("noVotesYet") : t("hostStartsVotes")} action={propose} />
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
      {thread && (
        <Sheet open={proposing} onClose={() => setProposing(false)} title={t("propose")}>
          <NewPollForm threadId={thread.id} onSent={() => setProposing(false)} />
        </Sheet>
      )}
    </TileBox>
  );
}

// ── Tasks ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function TasksTile({ id, lit, stay }: { id: Tile; lit: boolean; stay: Stay }) {
  const t = useTranslations("houseHub.plan");
  return (
    <TileBox id={id} lit={lit} title={t("tasks")}>
      <TaskList stay={stay} />
    </TileBox>
  );
}

// ── House rules ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The host changes the rules directly; the crew suggests a change – it becomes a vote in the House chat. */
function RulesTile({ id, lit, stay, isHost }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean }) {
  const t = useTranslations("houseHub.plan");
  const store = useStore();
  const thread = getCrewThread(store, stay.id);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const rules = stay.houseRules ?? [];
  const open = () => {
    setText(isHost ? rules.join("\n") : "");
    setEditing(true);
  };
  const action = isHost || thread ? <SmallAction onClick={open}>{isHost ? t("editRules") : t("suggest")}</SmallAction> : undefined;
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
        <ul className="flex list-disc flex-col gap-1 pl-5 text-body text-ink">
          {rules.slice(0, 6).map((r) => (
            <li key={r}>{r}</li>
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

/** The place: its link (this page is the crew's only, never public) and the check-in; the host edits them. */
function PlaceTile({ id, lit, stay, isHost }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean }) {
  const t = useTranslations("houseHub.place");
  const store = useStore();
  const [editing, setEditing] = useState(false);
  const link = stay.listing?.url ?? stay.accommodationLink;
  let domain = "";
  try {
    domain = link ? new URL(link).hostname.replace(/^www\./, "") : "";
  } catch {
    domain = "";
  }
  const practical = stay.practical ?? {};
  const [address, setAddress] = useState(practical.address ?? "");
  const [checkIn, setCheckIn] = useState(practical.checkIn ?? "");
  const [bring, setBring] = useState(practical.bring ?? "");
  const edit = isHost ? <SmallAction onClick={() => setEditing(true)}>{t("edit")}</SmallAction> : undefined;
  const empty = !link && !practical.address && !practical.checkIn;
  return (
    <TileBox id={id} lit={lit} title={t("link")} action={empty ? undefined : edit}>
      {empty ? (
        <Empty text={isHost ? t("noneHost") : t("noLink")} action={edit} />
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-body">
          {link && domain && (
            <>
              <dt className="text-muted">{t("listing")}</dt>
              <dd className="min-w-0 truncate">
                <a href={link} target="_blank" rel="noopener noreferrer" className="font-medium text-ink hover:underline">
                  {domain} ↗
                </a>
              </dd>
            </>
          )}
          {practical.address && (
            <>
              <dt className="text-muted">{t("address")}</dt>
              <dd className="text-ink">{practical.address}</dd>
            </>
          )}
          <dt className="text-muted">{t("checkInShort")}</dt>
          <dd className="text-ink">{practical.checkIn ?? t("noInfo")}</dd>
        </dl>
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
  const [due, setDue] = useState("");
  const [sent, setSent] = useState(false);
  const thread = getCrewThread(store, stay.id);
  const guests = Math.max(1, crewInOf(store, stay) - 1);
  const value = Number(amount.replace(",", "."));
  const perPerson = per === "person" ? value : value / guests;
  const ok = Boolean(thread) && value > 0 && due !== "";
  const send = () => {
    if (!ok || !thread) return;
    store.sendChatCard(thread.id, { kind: "payment", amountPerPerson: Math.round(perPerson), currency: stay.currency, deadline: `${due}T23:59:00Z` });
    setAmount("");
    setDue("");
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
      <label className="flex flex-wrap items-center gap-2 text-small text-muted">
        {t("due")}
        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-48" />
      </label>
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

