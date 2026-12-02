"use client";

// The House area's parts (CLAUDE.md "House-Bereich mit Reitern"): the head on every tab (photo, name, dates · place, status Planning ·
// Confirmed · Living · Ended, the tabs as capsules), the overview's six cards from what happens in the chat (Next up · Money · Open votes ·
// Decisions · Key info · Crew), Place (the link with its preview, the rooms with their tiers, the votes while picking together), Manage
// (host and co-host: requests, price, rooms, rules, dates, host kit, payout, close), Plan's dates (and "Pass the keys") and Crew's rooms.
import { CalendarDays, Check, KeyRound, Users, Vote, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { HostMoneyPanel } from "@/components/payments/HostMoney";
import { RoundTaskSheet } from "@/components/houses/RoundTaskSheet";
import { HostKit } from "@/components/share/HostKit";
import { CardArrow, CardIcon, type CardTone } from "@/components/ui/CardIcon";
import { Img } from "@/components/ui/Img";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PlacePreview } from "@/components/ui/PlacePreview";
import { Avatar } from "@/components/ui/Avatar";
import { useFormat } from "@/i18n/format";
import { lifestyleOf } from "@/lib/houseModel";
import { handoverDue } from "@/lib/houses/rounds";
import { holds } from "@/lib/houses/rules";
import { useRooms } from "@/lib/houses/useRooms";
import { openVote } from "@/lib/crewVotes";
import { crewInOf, findUser, getCrewThread, getMyPayment, paymentProgress, useStore } from "@/lib/store";
import type { ChatCard, Stay, User } from "@/lib/types";
import { cn, housePhotos } from "@/lib/utils";
import { CloseStayConfirm } from "./CrewMenu";
import { CrewVotes } from "./CrewVotes";
import { HouseRooms } from "./HouseRooms";
import { openRequestsOf, RequestsTab } from "./HouseManageParts";

const DAY = 86_400_000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

export type AreaStatus = "planning" | "confirmed" | "living" | "ended";

/** Where the House stands: before and not settled · everyone paid or booked · on now · over. */
export function areaStatusOf(stay: Stay, today: string): AreaStatus {
  if (stay.status === "completed" || today > stay.endDate) return "ended";
  if (today >= stay.startDate) return "living";
  if (stay.allPaidAt || stay.status === "booked") return "confirmed";
  return "planning";
}

/** Host or co-host: they manage the House (the co-host without the money). */
export const managesHouse = (stay: Stay, userId: string | null) => Boolean(userId) && (stay.hostId === userId || stay.coHostId === userId);

const STATUS_DOT: Record<AreaStatus, string> = { planning: "bg-ink/30", confirmed: "bg-success", living: "bg-(--brand-action)", ended: "bg-ink/15" };

/** The head on every tab: photo, name, dates · place, the status – and the tabs as capsules under it. */
export function AreaHead<T extends string>({ stay, status, actions, tabs, tab, onTab }: { stay: Stay; status: AreaStatus; actions?: ReactNode; tabs: readonly { value: T; label: string }[]; tab: T | null; onTab: (value: T) => void }) {
  const t = useTranslations("houseArea");
  const f = useFormat();
  const store = useStore();
  const photo = housePhotos(stay, findUser(store, stay.hostId))[0];
  const place = stay.location.area ? `${stay.location.area}, ${stay.location.city || stay.city}` : stay.location.city || stay.city || stay.region.split(",")[0];
  return (
    <div data-area-head className="flex flex-col gap-5 pt-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-surface-2">{photo && <Img src={photo} alt="" fill sizes="64px" className="object-cover" />}</span>
          <div className="min-w-0">
            <h1 id="house-area-title" className="truncate text-h2 text-ink">
              {stay.title}
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-body text-muted">
              <span>
                {f.stayDatesLong(stay)} · {place}
              </span>
              <span data-area-status={status} className="inline-flex items-center gap-1.5 rounded-full bg-(--fill) px-2.5 py-0.5 text-small font-medium text-ink">
                <span aria-hidden className={cn("size-1.5 rounded-full", STATUS_DOT[status])} />
                {t(`status.${status}`)}
              </span>
            </p>
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div role="tablist" aria-label={t("tabsLabel")} className="tab-scroll flex gap-2 overflow-x-auto">
        {tabs.map((x) => (
          <PanelCapsule key={x.value} role="tab" aria-selected={tab === x.value} on={tab === x.value} onClick={() => onTab(x.value)}>
            {x.label}
          </PanelCapsule>
        ))}
      </div>
    </div>
  );
}

// ── Overview ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function InfoCard({ icon, tone, title, dot = false, statement, rows = [], children, onOpen }: { icon: LucideIcon; tone: CardTone; title: string; dot?: boolean; statement: ReactNode; rows?: Array<{ label: string; value: ReactNode } | null | false>; children?: ReactNode; onOpen: () => void }) {
  const shown = rows.filter((r): r is { label: string; value: ReactNode } => Boolean(r)).slice(0, 3);
  return (
    <button type="button" onClick={onOpen} data-area-card className="area-card card-link flex min-h-52 flex-col rounded-3xl p-6 text-left">
      <CardArrow />
      <span className="flex items-center gap-2.5 pr-5">
        <CardIcon icon={icon} tone={tone} />
        <span className="flex-1 text-body font-semibold text-ink">{title}</span>
        {dot && <span aria-hidden className="size-2.5 rounded-full bg-(--brand-action)" />}
      </span>
      <span className="mt-5 block text-h3 text-ink">{statement}</span>
      {children}
      {shown.length > 0 && (
        <dl className="mt-auto flex flex-col gap-1.5 pt-5">
          {shown.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 text-small">
              <dt className="shrink-0 text-muted">{row.label}</dt>
              <dd className="min-w-0 truncate text-right text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </button>
  );
}

type Card = ChatCard;
const cardsOf = (store: ReturnType<typeof useStore>, stay: Stay): { card: Card; at: string }[] =>
  (getCrewThread(store, stay.id)?.messages ?? []).flatMap((m) => (m.card ? [{ card: m.card as Card, at: m.createdAt }] : []));

/** The dates ahead: moving in, the programme, the high point, moving out – from today on, the soonest first. */
export function upcomingOf(stay: Stay, today: string): { key: string; date: string; time?: string; title: string; kind: "in" | "out" | "program" | "peak" }[] {
  type Event = { key: string; date: string; time?: string; title: string; kind: "in" | "out" | "program" | "peak" };
  const list: Event[] = [
    { key: "in", date: stay.startDate, title: "", kind: "in" as const },
    ...(stay.program ?? []).map((p) => ({ key: p.id, date: addDays(stay.startDate, p.day - 1), time: p.time, title: p.title, kind: "program" as const })),
    ...(stay.peak?.hostDate ? [{ key: "peak", date: stay.peak.hostDate, title: stay.peak.hostText ?? "", kind: "peak" as const }] : []),
    { key: "out", date: stay.endDate, title: "", kind: "out" as const },
  ];
  return list.filter((e) => e.date >= today).toSorted((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
}

export function OverviewCards({ stay, crew, today, onOpen }: { stay: Stay; crew: User[]; today: string; onOpen: (view: "plan" | "chat" | "crew" | "place" | "manage" | "money") => void }) {
  const t = useTranslations("houseArea");
  const f = useFormat();
  const store = useStore();
  const me = store.currentUserId;
  const status = areaStatusOf(stay, today);
  const manages = managesHouse(stay, me);
  const isHost = stay.hostId === me;
  const cards = cardsOf(store, stay);
  // Next up
  const next = upcomingOf(stay, today)[0];
  const eventTitle = (e: NonNullable<typeof next>) => (e.kind === "in" ? t("next.in") : e.kind === "out" ? t("next.out") : e.title);
  // Money: the newest rent card, the shared costs still open (and what I owe).
  const rent = cards.findLast((c) => c.card.kind === "payment")?.card as Extract<Card, { kind: "payment" }> | undefined;
  const progress = paymentProgress(store, stay.id);
  const costs = cards.flatMap((c) => (c.card.kind === "cost" ? [c.card] : []));
  const openCosts = costs.filter((c) => c.split.some((s) => s.userId !== c.paidBy && !c.settled.includes(s.userId)));
  const owe = me ? openCosts.reduce((n, c) => n + (c.paidBy !== me && !c.settled.includes(me) ? (c.split.find((s) => s.userId === me)?.amount ?? 0) : 0), 0) : 0;
  const mine = getMyPayment(store, stay.id);
  const owes = !isHost && mine?.status === "pending" && Boolean(stay.paymentDueAt);
  // Votes: polls still open (no deadline or not past) and the crew's votes on the place and the dates; decisions: polls closed with a
  // winner, the picked place, the House agreement once confirmed.
  const nowIso = new Date(`${today}T12:00:00Z`).toISOString();
  const polls = cards.flatMap((c) => (c.card.kind === "poll" ? [c.card] : []));
  const openPolls = polls.filter((p) => !p.deadline || p.deadline > nowIso);
  const crewVotes = [openVote(stay, "accommodation"), openVote(stay, "dates")].filter(Boolean).length;
  const winner = (p: Extract<Card, { kind: "poll" }>) => p.options.toSorted((a, b) => b.votes.length - a.votes.length)[0];
  const decisions = [
    ...polls.filter((p) => p.deadline && p.deadline <= nowIso && winner(p)?.votes.length).map((p) => ({ label: p.question, value: winner(p)!.label })),
    ...cards.flatMap((c) => (c.card.kind === "place" && c.card.picked ? [{ label: t("decisions.place"), value: c.card.title }] : [])),
    ...(stay.agreement?.confirmedAt ? [{ label: t("decisions.agreement"), value: t("decisions.confirmed") }] : []),
  ];
  // Key info: from the House being confirmed on (the host always).
  const checkin = cards.findLast((c) => c.card.kind === "checkin")?.card as Extract<Card, { kind: "checkin" }> | undefined;
  const keyOpen = manages || status !== "planning";
  const address = checkin?.address || stay.practical?.address;
  const checkIn = [checkin?.time, checkin?.access].filter(Boolean).join(" · ") || stay.practical?.checkIn;
  const wifi = stay.practical?.wifi;
  // Crew: faces and rooms.
  const rooms = useRooms(stay);
  const roomOf = (id: string) => rooms.find((r) => r.stays.some((s) => s.personId === id && holds(s)))?.label;
  return (
    <div data-area-overview className="grid grid-cols-1 gap-4 md:grid-cols-2 split:grid-cols-4">
      <InfoCard icon={CalendarDays} tone="indigo" title={t("cards.next")} statement={next ? eventTitle(next) : t("next.none")} rows={next ? [{ label: f.day(next.date), value: next.time ?? "" }] : []} onOpen={() => onOpen("plan")} />
      <InfoCard
        icon={Wallet}
        tone="green"
        title={t("cards.money")}
        dot={owes || owe > 0}
        statement={progress.count > 0 ? t("money.paidOf", { paid: progress.paidCount, total: progress.count }) : rent ? t("money.rent") : t("money.none")}
        rows={[
          { label: t("money.costs"), value: String(openCosts.length) },
          owe > 0 && { label: t("money.youOwe"), value: f.price(owe, openCosts[0]?.currency ?? stay.currency) },
          owes && { label: t("money.yourShare"), value: t("money.due") },
        ]}
        onOpen={() => onOpen(isHost ? "manage" : "money")}
      />
      <InfoCard icon={Vote} tone="blue" title={t("cards.votes")} dot={openPolls.length + crewVotes > 0} statement={t("votes.open", { count: openPolls.length + crewVotes })} rows={openPolls.slice(0, 2).map((p) => ({ label: p.question, value: t("votes.voted", { count: new Set(p.options.flatMap((o) => o.votes)).size }) }))} onOpen={() => onOpen("chat")} />
      <InfoCard icon={Check} tone="gray" title={t("cards.decisions")} statement={t("decisions.count", { count: decisions.length })} rows={decisions.slice(-3)} onOpen={() => onOpen("plan")} />
      <InfoCard
        icon={KeyRound}
        tone="teal"
        title={t("cards.key")}
        statement={keyOpen ? (address ?? t("key.notYet")) : t("key.later")}
        rows={keyOpen ? [{ label: t("key.checkIn"), value: checkIn || t("key.notYet") }, { label: t("key.wifi"), value: wifi || t("key.notYet") }] : []}
        onOpen={() => onOpen("place")}
      />
      <InfoCard icon={Users} tone="pink" title={t("cards.crew")} statement={t("crew.line", { in: crewInOf(store, stay), total: stay.spotsTotal })} onOpen={() => onOpen("crew")}>
        <span className="mt-3 flex -space-x-2">
          {crew.slice(0, 6).map((u) => (
            <Avatar key={u.id} user={u} size="sm" className="ring-2 ring-surface" />
          ))}
        </span>
        <span className="mt-auto block truncate pt-5 text-small text-muted">{crew.flatMap((u) => (roomOf(u.id) ? [`${u.name.split(" ")[0]} · ${roomOf(u.id)}`] : [])).join(" · ") || t("crew.noRooms")}</span>
      </InfoCard>
    </div>
  );
}

// ── Plan: the dates ahead and "Pass the keys" ───────────────────────────────────────────────────────────────────────────────────

export function PlanDates({ stay, today }: { stay: Stay; today: string }) {
  const t = useTranslations("houseArea");
  const f = useFormat();
  const store = useStore();
  const [handover, setHandover] = useState(false);
  const list = upcomingOf(stay, today);
  const canHand = stay.hostId === store.currentUserId && handoverDue(stay, today);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-subhead text-ink">{t("plan.dates")}</h2>
      {list.length === 0 ? (
        <p className="text-body text-muted">{t("next.none")}</p>
      ) : (
        <ul className="flex flex-col">
          {list.map((e) => (
            <li key={e.key} className="flex items-baseline gap-4 border-t border-line py-2.5 first:border-t-0">
              <span className="w-28 shrink-0 text-small tabular-nums text-muted">
                {f.day(e.date)}
                {e.time ? ` · ${e.time}` : ""}
              </span>
              <span className="text-body text-ink">{e.kind === "in" ? t("next.in") : e.kind === "out" ? t("next.out") : e.title}</span>
            </li>
          ))}
        </ul>
      )}
      {canHand && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-4">
          <span className="text-body text-ink">{t("plan.passKeys")}</span>
          <PanelCapsule onClick={() => setHandover(true)}>{t("plan.passKeysAction")}</PanelCapsule>
        </div>
      )}
      <RoundTaskSheet task={handover ? { kind: "handover", stay } : null} onClose={() => setHandover(false)} />
    </section>
  );
}

// ── Crew: rooms, stays, lifestyle, co-host ──────────────────────────────────────────────────────────────────────────────────────

export function CrewRooms({ stay }: { stay: Stay }) {
  const t = useTranslations("houseArea");
  const tLife = useTranslations("house.model.lifestyles");
  const tRooms = useTranslations("roomPrices");
  const f = useFormat();
  const store = useStore();
  const rooms = useRooms(stay);
  const rows = rooms.flatMap((room) => room.stays.filter((s) => holds(s) && s.personId).map((s) => ({ room, stay: s, user: findUser(store, s.personId) })));
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-subhead text-ink">{t("crew.rooms")}</h2>
      <p className="text-small text-muted">{t("crew.lifestyle", { lifestyle: tLife(`${lifestyleOf(stay)}.name` as "focus.name") })}</p>
      <ul className="flex flex-col">
        {rows.map(({ room, stay: s, user }) => (
          <li key={`${room.id}-${s.personId}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-2.5 first:border-t-0">
            {user && <Avatar user={user} size="sm" />}
            <span className="min-w-0 flex-1 text-body text-ink">
              {user?.name.split(" ")[0] ?? "–"}
              {s.personId === stay.hostId && <span className="ml-2 text-small text-muted">{t("crew.host")}</span>}
              {s.personId === stay.coHostId && <span className="ml-2 rounded-full bg-(--fill) px-2 py-0.5 text-small text-ink">{t("crew.coHost")}</span>}
            </span>
            <span className="text-small text-ink">
              {room.label}
              {room.tier && ` · ${tRooms(`tiers.${room.tier}`)}`}
            </span>
            <span className="w-40 text-right text-small tabular-nums text-muted">{f.stayDates({ startDate: s.from, endDate: s.to })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── Place ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function PlaceTab({ stay }: { stay: Stay }) {
  const t = useTranslations("houseArea");
  const store = useStore();
  const url = stay.listing?.url ?? stay.accommodationLink;
  const picking = stay.accommodationStatus !== "locked";
  // The place proposals from the chat (Place cards), while picking together.
  const proposals = picking ? cardsOf(store, stay).flatMap((c) => (c.card.kind === "place" ? [c.card] : [])) : [];
  return (
    <div className="flex max-w-[860px] flex-col gap-10">
      <section className="flex flex-col gap-3">
        <h2 className="text-subhead text-ink">{t("place.link")}</h2>
        {url ? <PlacePreview url={url} preview={stay.linkPreview ?? null} where={{ city: stay.city, region: stay.region }} lifestyle={lifestyleOf(stay)} fallbackTitle={stay.listing?.title} className="max-w-[520px]" /> : <p className="text-body text-muted">{picking ? t("place.picking") : t("place.noLink")}</p>}
      </section>
      <HouseRooms stay={stay} />
      {picking && (
        <section className="flex flex-col gap-3">
          <h2 className="text-subhead text-ink">{t("place.proposals")}</h2>
          <CrewVotes stay={stay} />
          {proposals.length > 0 ? (
            <ul className="flex flex-col">
              {proposals.map((p) => (
                <li key={`${p.url}-${p.title}`} className="flex items-baseline justify-between gap-4 border-t border-line py-2.5 first:border-t-0">
                  <a href={p.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-body text-ink hover:underline">
                    {p.title}
                  </a>
                  <span className="shrink-0 text-small text-muted">{p.picked ? t("place.picked") : t("place.agreed", { count: p.agreedBy.length })}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body text-muted">{t("place.noProposals")}</p>
          )}
        </section>
      )}
    </div>
  );
}

// ── Manage (host and co-host) ──────────────────────────────────────────────────────────────────────────────────────────────────

export function ManageTab({ stay, extra }: { stay: Stay; /** The host's further parts (payments, tasks …) */ extra?: ReactNode }) {
  const t = useTranslations("houseArea");
  const store = useStore();
  const isHost = stay.hostId === store.currentUserId;
  const { requests, waitlistRequests } = openRequestsOf(store, stay);
  const [closing, setClosing] = useState(false);
  const edit = (detail?: string) => `/your-houses/${stay.id}/edit${detail ? `?detail=${detail}` : ""}`;
  const settings: { key: string; href: string; value?: string }[] = [
    { key: "price", href: edit("price") },
    { key: "rooms", href: edit("rooms") },
    { key: "rules", href: edit("rules") },
    { key: "dates", href: edit("dates") },
  ];
  return (
    <div className="flex max-w-[860px] flex-col gap-12">
      <section id="manage-requests" className="flex flex-col gap-3">
        <h2 className="text-subhead text-ink">{t("manage.requests", { count: requests.length + waitlistRequests.length })}</h2>
        <RequestsTab stay={stay} requests={requests} waitlistRequests={waitlistRequests} />
      </section>
      {isHost && (
        <section className="flex flex-col gap-3">
          <h2 className="text-subhead text-ink">{t("manage.house")}</h2>
          <ul className="flex flex-col">
            {settings.map((s) => (
              <li key={s.key} className="border-t border-line first:border-t-0">
                <Link href={s.href} className="flex min-h-11 items-center justify-between gap-3 py-2 text-body text-ink hover:underline">
                  {t(`manage.${s.key}` as "manage.price")}
                  <span className="text-small text-muted">{t("manage.edit")} →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {extra}
      {isHost && (
        <section id="manage-kit" className="flex flex-col gap-3">
          <HostKit stays={[stay]} title={t("manage.kit")} />
        </section>
      )}
      {isHost && (
        <section id="manage-payout" className="flex flex-col gap-3">
          <h2 className="text-subhead text-ink">{t("manage.payout")}</h2>
          <HostMoneyPanel stay={stay} />
        </section>
      )}
      {isHost && (stay.status === "published" || stay.status === "booked") && (
        <section className="flex flex-col items-start gap-3">
          <h2 className="text-subhead text-ink">{t("manage.close")}</h2>
          <p className="text-body text-muted">{t("manage.closeText")}</p>
          <button type="button" onClick={() => setClosing(true)} className="text-body font-semibold text-danger hover:underline">
            {t("manage.closeAction")}
          </button>
          <CloseStayConfirm open={closing} onClose={() => setClosing(false)} onConfirm={() => store.closeStay(stay.id)} />
        </section>
      )}
      {!isHost && <p className="text-small text-muted">{t("manage.coHostNote")}</p>}
    </div>
  );
}
