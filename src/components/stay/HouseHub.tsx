"use client";

// The crew's part of the public House page (CLAUDE.md "Hausseite je Nutzerstatus", "Manage-Seite entfernt"): the phase bar, Plan, Costs,
// House rules and the dates (each an anchor: #house-plan, #house-costs, #house-rules, #house-dates), the host's requests (#house-requests),
// a bow step and the memory photo – and the crew's ⋯ items (useCrewMenu). There is no separate manage page any more.
import { CrewMixField } from "@/components/stay/CrewMixField";
import { crewMixOf, diverseAllowed } from "@/lib/crewMix";
import { ShareBreakdown } from "@/components/ui/ShareBreakdown";
import { isExternalHouse, priceForMember } from "@/lib/pricing";
import { JOIN_MODES, joinModeOf } from "@/lib/houseModel";
import { openContactSimpulo } from "@/lib/contactSimpulo";
import { PLACES_OWNER } from "@/lib/placesOwner";
import { Check, ChevronDown, Pencil } from "lucide-react";
import { runAgainHref } from "@/components/create/model";
import { ShareFormatSwitch, useIdeaShareMenu } from "@/components/formats/ShareFormatSwitch";
import { useRouter, useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useHouseShareSheet } from "@/components/share/HouseShare";
import { SharePrompt } from "@/components/share/SharePrompt";
import { HostKit } from "@/components/share/HostKit";
import { memoryShareable, useShareCards } from "@/components/share/shareCards";
import { GroupPhotoForm, MemoryCard } from "./GroupPhoto";
import { ConfirmSheet } from "@/components/ui/ConfirmSheet";
import { Input, Textarea } from "@/components/ui/Input";
import { grouped, type MoreMenuItem } from "@/components/ui/MoreMenu";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Sheet } from "@/components/ui/Sheet";
import { heldInvites } from "@/lib/invites";
import { PAY_DEADLINE_H, SPOTS_LIMITS } from "@/config/policies";
import { HOUSE_PHASES, houseDatesOf, houseStateOf } from "@/lib/housePhase";
import { waitlistRequestsOf } from "@/lib/waitlist";
import { crewInOf, findUser, getCrewThread, settingsOf, useStore } from "@/lib/store";
import type { ChatCard, Message, Stay } from "@/lib/types";
import { PlaceStatusLine } from "@/components/stay/HouseBody";
import { cn, openSpots } from "@/lib/utils";
import { ArcStepPanel } from "./ArcParts";
import { useNow } from "@/lib/useNow";
import { useToast } from "@/components/ui/Toast";

type Role = "host" | "member";
type PollMessage = Message & { card: Extract<ChatCard, { kind: "poll" }> };
/** The crew's sections – each is an anchor on the House page (#house-plan, #house-costs, #house-rules, #house-dates). */
type Tile = "next" | "costs" | "votes" | "rules";
const TILE_ANCHOR: Record<Tile, string> = { votes: "house-plan", costs: "house-costs", rules: "house-rules", next: "house-dates" };

const DAY = 86_400_000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** The dates ahead: moving in, the programme, the high point, moving out – from today on, the soonest first. */
export function upcomingOf(stay: Stay, today: string): { key: string; date: string; time?: string; title: string; kind: "in" | "out" | "program" | "peak" }[] {
  type Event = { key: string; date: string; time?: string; title: string; kind: "in" | "out" | "program" | "peak" };
  const list: Event[] = [
    // Moving in and out with the times the host set – the same source as Your houses (lib/housePhase.ts houseDatesOf).
    { key: "in", date: stay.startDate, ...(houseDatesOf(stay)[0].time && { time: houseDatesOf(stay)[0].time }), title: "", kind: "in" as const },
    ...(stay.program ?? []).map((p) => ({ key: p.id, date: addDays(stay.startDate, p.day - 1), time: p.time, title: p.title, kind: "program" as const })),
    ...(stay.peak?.hostDate ? [{ key: "peak", date: stay.peak.hostDate, title: stay.peak.hostText ?? "", kind: "peak" as const }] : []),
    { key: "out", date: stay.endDate, ...(houseDatesOf(stay)[1].time && { time: houseDatesOf(stay)[1].time }), title: "", kind: "out" as const },
  ];
  return list.filter((e) => e.date >= today).toSorted((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
}

/** A House's open requests: verified guests first (they put their ID behind it), then whichever expires first (the oldest); the waitlist's apart. */
export function openRequestsOf(store: ReturnType<typeof useStore>, stay: Stay) {
  const verified = (userId: string) => Boolean(findUser(store, userId)?.verified);
  const requests = store.joinRequests
    .filter((r) => r.stayId === stay.id && r.status === "pending")
    .toSorted((a, b) => Number(verified(b.userId)) - Number(verified(a.userId)) || a.createdAt.localeCompare(b.createdAt));
  return { requests, waitlistRequests: waitlistRequestsOf(store, stay.id) };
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

/**
 * The crew's ⋯ on the House page (CLAUDE.md "Manage-Seite entfernt"): what the former manage page held – Settings, Share and the host kit (host), Run it
 * again (host, from the start), Mute the chat, Report a problem (crew on an owner's place), Close / Leave. Returns the items and the sheets.
 */
export function useCrewMenu(stay: Stay, role: Role | null): { items: MoreMenuItem[]; sheets: ReactNode } {
  const t = useTranslations("houseHub");
  const store = useStore();
  const router = useRouter();
  const now = useNow();
  const isHost = role === "host";
  const today = now === null ? "" : new Date(now).toISOString().slice(0, 10);
  const thread = getCrewThread(store, stay.id);
  const share = useHouseShareSheet(stay);
  const me = findUser(store, store.currentUserId ?? "");
  const muted = thread ? (settingsOf(me).mutedThreads ?? []).includes(thread.id) : false;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [kitOpen, setKitOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const ownerPlace = PLACES_OWNER ? store.places.find((p) => p.listing && (p.id === stay.simpuloPlaceId || p.id === stay.placeId)) : undefined;
  // "Share as an idea" / "Withdraw idea" (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe") – the host only.
  const idea = useIdeaShareMenu(stay);
  if (!role) return { items: [], sheets: null };
  const items: MoreMenuItem[] = grouped(
    isHost ? [{ label: t("menu.settings"), onSelect: () => setSettingsOpen(true) }, { label: t("menu.share"), onSelect: share.open }, { label: t("menu.hostKit"), onSelect: () => setKitOpen(true) }] : [],
    // "Run it again" (CLAUDE.md "Houses als Serien"): the host, once the House has started or ended – the next season.
    isHost && today && stay.startDate <= today ? [{ label: t("runAgain"), onSelect: () => router.push(runAgainHref(stay.id)) }] : [],
    isHost && idea.item ? [idea.item] : [],
    thread ? [{ label: muted ? t("menu.unmute") : t("menu.mute"), onSelect: () => store.toggleMuteThread(thread.id) }] : [],
    // "Report a problem" (CLAUDE.md "Eigentümer-Onboarding mit Identitätsprüfung"): the crew of a House on an owner's place tells Simpulo.
    !isHost && ownerPlace ? [{ label: t("menu.report"), onSelect: () => openContactSimpulo({ role: "crew", stayId: stay.id, placeId: ownerPlace.id, topic: "place" }) }] : [],
    [{ label: isHost ? t("menu.close") : t("menu.leave"), onSelect: () => setConfirm(true), danger: true }],
  );
  const sheets = (
    <>
      {share.sheet}
      {isHost && idea.sheet}
      {isHost && (
        <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title={t("menu.settings")}>
          <SettingsBody stay={stay} />
        </Sheet>
      )}
      {/* The host kit (CLAUDE.md "Founding Host, Host-Kit"): story, bio link, community post – for this House. */}
      {isHost && (
        <Sheet open={kitOpen} onClose={() => setKitOpen(false)} title={t("menu.hostKit")}>
          <HostKit stays={[stay]} />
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
    </>
  );
  return { items, sheets };
}

/** A bow step opened from the chat (?arc=) and, from the last evening on, the memory group photo – above the crew's sections. */
function CrewMoments({ stay }: { stay: Stay }) {
  const params = useSearchParams();
  const now = useNow();
  const shareCards = useShareCards();
  const tGroup = useTranslations("groupPhoto");
  const arcStep = params.get("arc");
  const today = now === null ? "" : new Date(now).toISOString().slice(0, 10);
  return (
    <>
      {arcStep && <ArcStepPanel key={arcStep} stay={stay} stepId={arcStep} />}
      {/* The memory group photo (CLAUDE.md "Andenken-Gruppenfoto"): from the last evening on. */}
      {today && (stay.groupPhoto || today >= stay.endDate) && (
        <section data-hub-memory className="flex flex-col gap-3">
          {stay.groupPhoto ? <MemoryCard stay={stay} /> : <p className="text-body text-ink">{tGroup("timeTitle")}</p>}
          <GroupPhotoForm stay={stay} />
          {stay.groupPhoto && memoryShareable(stay) && <SharePrompt kind="memory" id={stay.id} spec={shareCards.memory(stay)} />}
        </section>
      )}
    </>
  );
}

/**
 * The five steps Crew → Place → Costs → Pay → Move in (CLAUDE.md "Status-Karte – Fortschrittsleiste"): dark in the status card; `light` on
 * the House page (CLAUDE.md "Hausseite je Nutzerstatus") – black on the light ground, the current dot still --status-current (#F0633A).
 */
export function PhaseSteps({ stay, current, light = false }: { stay: Stay; current: number; light?: boolean }) {
  const t = useTranslations("houseHub.status");
  return (
    <div key={stay.id} data-hub-timeline data-tone={light ? "light" : undefined} className="status-steps relative" style={{ ["--steps" as string]: HOUSE_PHASES.length - 1, ["--current" as string]: current }}>
      <div className="relative h-4">
        <span aria-hidden className="status-track" />
        <span aria-hidden className="status-bar" />
        <ol aria-label={t("label")} className="relative z-10 flex h-4 items-center justify-between">
          {HOUSE_PHASES.map((phase, i) => {
            const state = i < current ? "done" : i === current ? "current" : "open";
            return (
              <li key={phase} data-step-state={state} aria-current={state === "current" ? "step" : undefined} className="grid size-4 place-items-center">
                <span aria-hidden className="status-dot" style={{ ["--i" as string]: i }} />
                <span className="sr-only">{t(`steps.${phase}`)}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <div aria-hidden className="relative mt-2 h-5">
        {HOUSE_PHASES.map((phase, i) => {
          const state = i < current ? "done" : i === current ? "current" : "open";
          return (
            <span key={phase} data-label-state={state} className="status-label text-small" style={{ ["--i" as string]: i }}>
              {t(`steps.${phase}`)}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** One section: the card tone, no edge, the title and an optional action on the right; lit up when focused. Height from its content. */
function TileBox({ id, lit, title, action, children, className }: { id: Tile; lit: boolean; title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={TILE_ANCHOR[id]} data-hub-tile={id} className={cn("hub-card flex min-w-0 scroll-mt-[calc(var(--header-total)+96px)] flex-col gap-3 rounded-(--card-radius) p-5 outline-2 outline-offset-2 outline-transparent transition-[outline-color] duration-500", lit && "outline-(--text)", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-body font-semibold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** An empty area folded to ONE line (CLAUDE.md "Manage-Seite neu"): "Plan · nothing open   + Propose" – it opens only with content. */
function FoldedTile({ id, lit, title, status, action }: { id: Tile; lit: boolean; title: string; status: string; action?: ReactNode }) {
  return (
    <section id={TILE_ANCHOR[id]} data-hub-tile={id} data-hub-folded className={cn("hub-card flex min-w-0 scroll-mt-[calc(var(--header-total)+96px)] flex-wrap items-center justify-between gap-3 rounded-(--card-radius) px-5 py-3.5 outline-2 outline-offset-2 outline-transparent transition-[outline-color] duration-500", lit && "outline-(--text)")}>
      <p className="min-w-0 flex-1 text-body text-ink">
        <span className="font-semibold">{title}</span>
        <span className="text-muted"> · {status}</span>
      </p>
      {action}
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

/** A small action: outlined (no grey fill), `on` black – the page's one strong colour. */
function SmallAction({ onClick, children, on }: { onClick: () => void; children: ReactNode; on?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-small font-semibold transition-colors", on ? "bg-(--action-bg) text-(--action-text) hover:bg-(--action-hover)" : "border border-(--line) text-ink hover:border-ink/40")}>
      {children}
    </button>
  );
}

// ── Next up ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function NextTile({ id, lit, stay, today }: { id: Tile; lit: boolean; stay: Stay; today: string }) {
  const t = useTranslations("houseHub.overview");
  const tNext = useTranslations("houseArea.next");
  const tDate = useTranslations("houses.home.dash.coming");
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
              <span className="min-w-0 text-body text-ink">{/* Check-in and move out word for word as Your houses' Next up (lib/housePhase.ts houseDatesOf). */}
                {e.kind === "in" ? (e.time ? tDate("checkInAt", { time: e.time }) : tDate("checkIn")) : e.kind === "out" ? (e.time ? tDate("moveOutAt", { time: e.time }) : tDate("moveOut")) : `${e.title}${e.time ? ` · ${e.time}` : ""}`}</span>
            </li>
          ))}
        </ul>
      )}
    </TileBox>
  );
}

// ── Crew ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Costs (CLAUDE.md "Costs statt Money"): your share and its status, "x of y paid" – opens to the people; the host asks for shares. */
function CostsTile({ id, lit, stay, isHost }: { id: Tile; lit: boolean; stay: Stay; isHost: boolean }) {
  const t = useTranslations("houseHub.costs");
  const store = useStore();
  const me = store.currentUserId;
  const [listOpen, setListOpen] = useState(false);
  // Info only (CLAUDE.md "Manage-Seite – Timeline, Doppelungen"): your share, its status, "x of y paid" – paying lives in the status card.
  // The same source as Your houses (lib/housePhase.ts): no costs before the phase "pay" – and then exactly the share that's owed.
  const state = houseStateOf(stay, store.payments, crewInOf(store, stay), me);
  const payments = state.costsSet ? store.payments.filter((p) => p.stayId === stay.id && p.status !== "refunded") : [];
  const paid = payments.filter((p) => p.status === "paid").length;
  const mine = state.costsSet ? state.mine : undefined;
  const total = stay.totalPrice ?? (stay.pricePerPerson ? stay.pricePerPerson * stay.spotsTotal : null);
  const share = !state.costsSet ? null : (mine?.share ?? (total ? Math.round(total / Math.max(1, stay.spotsTotal)) : null));
  const people = payments.map((p) => ({ p, u: findUser(store, p.userId) }));
  return (
    <TileBox id={id} lit={lit} title={t("title")}>
      {share === null && payments.length === 0 ? (
        <Empty text={t("none")} />
      ) : (
        <>
          {share !== null && (
            // Your share as one end price; the rent share · Simpulo service folded under "What's included" (the host pays no service).
            <ShareBreakdown rentShare={share} service={mine ? mine.fee : priceForMember(stay, isHost ? me : null, share).service} currency={stay.currency} inViewerCurrency />
          )}
          {mine && (
            <p data-hub-my-share className={cn("text-small", mine.status === "paid" ? "font-semibold text-ink" : "text-muted")}>{mine.status === "paid" ? t("paid") : t("open")}</p>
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
                      <span className={p.status === "paid" ? "text-ink" : "text-muted"}>{p.status === "paid" ? `${t("paidShort")} ✓` : t("openShort")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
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
  const [expanded, setExpanded] = useState(false);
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
  const proposeSheet = thread && (
    <Sheet open={proposing} onClose={() => setProposing(false)} title={t("propose")}>
      <NewPollForm threadId={thread.id} onSent={() => setProposing(false)} />
    </Sheet>
  );
  // Nothing open (no vote, no task): one line with "+ Propose" – a tap on the line opens it to add a task.
  if (polls.length === 0 && (stay.tasks ?? []).length === 0 && !expanded)
    return (
      <>
        <FoldedTile
          id={id}
          lit={lit}
          title={t("plan")}
          status={t("nothingOpen")}
          action={
            <span className="flex gap-2">
              <SmallAction onClick={() => setExpanded(true)}>{t("addTask")}</SmallAction>
              {canVote && <SmallAction onClick={() => setProposing(true)}>{t("propose")}</SmallAction>}
            </span>
          }
        />
        {proposeSheet}
      </>
    );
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
      {proposeSheet}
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
  const sheet = (
    <Sheet open={editing} onClose={() => setEditing(false)} title={isHost ? t("editRules") : t("suggest")}>
      <div data-hub-rules className="flex flex-col gap-3">
        {!isHost && <p className="text-small text-muted">{t("suggestHint")}</p>}
        <Textarea rows={isHost ? 6 : 3} value={text} onChange={(e) => setText(e.target.value)} placeholder={isHost ? t("rulesHint") : t("suggestPlaceholder")} aria-label={t("rules")} />
        <PanelCapsule on disabled={!isHost && !text.trim()} onClick={save} className="w-fit">
          {isHost ? t("save") : t("suggestSend")}
        </PanelCapsule>
      </div>
    </Sheet>
  );
  if (rules.length === 0)
    return (
      <>
        <FoldedTile id={id} lit={lit} title={t("rules")} status={t("noneYet")} action={action} />
        {sheet}
      </>
    );
  return (
    <TileBox id={id} lit={lit} title={t("rules")} action={action}>
      <ul className="flex flex-wrap gap-2">
        {rules.map((r, i) => (
          <li key={`${stay.id}-${i}`} className="rounded-full border border-(--line) px-3.5 py-1.5 text-nav text-ink">
            {r}
          </li>
        ))}
      </ul>
      {sheet}
    </TileBox>
  );
}

// ── The place ────────────────────────────────────────────────────────────────────────────────────────────────────────────────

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


// ── The House page for its crew (CLAUDE.md "Hausseite je Nutzerstatus") ──────────────────────────────────────────────────────

/**
 * Under the crew row on the public House page, for a member or the host: the light phase bar, then Plan (votes + tasks), Costs (info only),
 * House rules (the crew suggests a change, the host edits) and the dates – an empty area is one line. The host first gets "Requests" (equal
 * Accept · Decline, "Spot + accept" when full) and the spots ± . The same tiles as the House area – one source.
 */
export function HouseRoleSections({ stay, role }: { stay: Stay; role: Role }) {
  const t = useTranslations("houseHub");
  const tNext = useTranslations("houseArea.next");
  const store = useStore();
  const now = useNow();
  const isHost = role === "host";
  const state = houseStateOf(stay, store.payments, crewInOf(store, stay), store.currentUserId);
  const current = HOUSE_PHASES.indexOf(state.phase);
  const today = now === null ? "" : new Date(now).toISOString().slice(0, 10);
  const off = { lit: false };
  // "Request shares" (CLAUDE.md "Beitreten und Bezahlen getrennt"): the host, once the place is picked – a sheet with the amount.
  const [asking, setAsking] = useState(false);
  return (
    <div data-house-role-sections={role} className="flex max-w-[760px] flex-col gap-(--card-gap)">
      <CrewMoments stay={stay} />
      {isHost && <HostRequestsSection stay={stay} />}
      <section data-house-phase className="flex flex-col gap-3 py-2">
        <PhaseSteps stay={stay} current={current} light />
      </section>
      <PlaceRow stay={stay} />
      <PlanTile id="votes" {...off} stay={stay} isHost={isHost} />
      {state.costsSet ? (
        <CostsTile id="costs" {...off} stay={stay} isHost={isHost} />
      ) : (
        <FoldedTile id="costs" {...off} title={t("costs.title")} status={t("costs.none")} action={isHost && state.phase === "costs" ? <SmallAction onClick={() => setAsking(true)}>{t("status.requestShares")}</SmallAction> : undefined} />
      )}
      <RulesTile id="rules" {...off} stay={stay} isHost={isHost} />
      {today && upcomingOf(stay, today).length > 0 ? <NextTile id="next" {...off} stay={stay} today={today} /> : <FoldedTile id="next" {...off} title={t("overview.nextTitle")} status={tNext("none")} />}
      {isHost && (
        <Sheet open={asking} onClose={() => setAsking(false)} title={t("status.requestShares")}>
          <RequestMoneyForm stay={stay} />
        </Sheet>
      )}
    </div>
  );
}

/**
 * The place (id "house-place" – Needs you "Choose the place" and "Confirm the booking" land here): its status (chosen · booked · still
 * looking, `PlaceStatusLine`) and, while the crew votes on it, the deadline.
 */
function PlaceRow({ stay }: { stay: Stay }) {
  const t = useTranslations("houseHub.roleSections");
  const fmt = useFormatter();
  const vote = stay.accommodationVote;
  const due = vote && !vote.closedAt && !vote.decidedOptionId ? vote.deadline : undefined;
  return (
    <section id="house-place" data-house-place-row className="hub-card flex scroll-mt-[calc(var(--header-total)+96px)] flex-wrap items-center justify-between gap-3 rounded-(--card-radius) px-5 py-3.5">
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-body font-semibold text-ink">{t("placeTitle")}</h2>
        <PlaceStatusLine stay={stay} />
      </span>
      {due && <span className="shrink-0 text-small text-muted">{t("chooseBy", { date: fmt.dateTime(new Date(`${due}T12:00:00Z`), { day: "numeric", month: "short" }) })}</span>}
    </section>
  );
}

/** The host's open requests on the House page (id "house-requests" – the capsule's "3 requests ↓" scrolls here), and the spots ± . */
function HostRequestsSection({ stay }: { stay: Stay }) {
  const t = useTranslations("houseHub");
  const store = useStore();
  const now = useNow();
  const showToast = useToast();
  const { requests } = openRequestsOf(store, stay);
  const full = openSpots(stay) < 1;
  const canAddSpot = stay.spotsTotal < SPOTS_LIMITS.max;
  const inCount = crewInOf(store, stay);
  // Only before move-in; a removed spot is always a FREE one (never the crew's, never one held by an invite).
  const editable = now !== null && stay.startDate > new Date(now).toISOString().slice(0, 10);
  const taken = inCount + heldInvites(store.joinRequests, stay.id).length;
  const canAdd = editable && canAddSpot;
  const canRemove = editable && stay.spotsTotal > Math.max(SPOTS_LIMITS.min, taken);
  const changeSpots = (delta: 1 | -1) => {
    store.changeSpots(stay.id, delta);
    showToast(t("crew.spotsChanged"));
  };
  const pill = "h-9 min-w-28 rounded-full border border-(--line) px-4 text-nav font-semibold text-ink transition-colors hover:border-ink/40 disabled:opacity-40";
  return (
    <section id="house-requests" data-house-requests className="hub-card flex scroll-mt-[calc(var(--header-total)+96px)] flex-col gap-4 rounded-(--card-radius) p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-body font-semibold text-ink">{t("crew.requestsTitle", { count: requests.length })}</h2>
        <span className="flex items-center gap-2">
          <span className="text-small text-muted">{t("crew.crewOf", { in: inCount, total: stay.spotsTotal })}</span>
          <button type="button" disabled={!canRemove} onClick={() => changeSpots(-1)} aria-label={t("crew.removeSpot")} className="grid size-8 place-items-center rounded-full border border-(--line) text-body font-semibold text-ink transition-colors hover:border-ink/40 disabled:opacity-40">
            –
          </button>
          <button type="button" disabled={!canAdd} onClick={() => changeSpots(1)} aria-label={t("crew.addSpot")} className="grid size-8 place-items-center rounded-full border border-(--line) text-body font-semibold text-ink transition-colors hover:border-ink/40 disabled:opacity-40">
            +
          </button>
        </span>
      </div>
      {requests.length === 0 ? (
        <p className="text-body text-muted">{t("roleSections.noRequests")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {full && <li className="text-small text-muted">{t("status.fullHint")}</li>}
          {requests.map((r) => {
            const u = findUser(store, r.userId);
            return (
              <li key={r.id} data-house-request={r.id} className="flex flex-wrap items-center gap-3">
                <PersonPhoto src={u?.photos[0]} alt="" name={u?.name} size={40} className="size-10 shrink-0 rounded-full" />
                <span className="min-w-0 flex-1 text-body font-semibold text-ink">{u?.name.split(" ")[0] ?? ""}</span>
                <button
                  type="button"
                  disabled={full && !canAddSpot}
                  onClick={() => {
                    if (full) store.changeSpots(stay.id, 1);
                    store.acceptRequest(r.id);
                  }}
                  className={pill}
                >
                  {full ? t("status.addSpotAccept") : t("status.accept")}
                </button>
                <button type="button" onClick={() => store.declineRequest(r.id)} className={pill}>
                  {t("status.decline")}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
