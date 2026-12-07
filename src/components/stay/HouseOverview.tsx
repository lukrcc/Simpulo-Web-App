"use client";

// The House area as ONE overview page (CLAUDE.md "House-Bereich als Übersicht"): the same build as Your houses, only for this House – no
// tabs; the House chat lives in Messages only. Head: "‹ Your houses", name, dates · place, the status capsule. Row 1 (one height,
// --card-h-standard, widths 1 · 2 · 1): the hero card · Coming up (only this House) · Money. Row 2 (four cards, one height): Key info · Place
// · Crew · Votes. Host and co-host: the page's capsule beside the tab bar ("Requests {n}" · "Manage").
import { ChevronLeft, KeyRound, Settings as SettingsIcon, Inbox, Users, Vote, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type CSSProperties, type ReactNode } from "react";
import { PageActionCapsule } from "@/components/layout/PageActionCapsule";
import { CARD } from "@/components/profile/ProfileCards";
import { buttonStyles } from "@/components/ui/ActionButton";
import { Avatar } from "@/components/ui/Avatar";
import { CardIcon } from "@/components/ui/CardIcon";
import { CardTab } from "@/components/ui/CardTab";
import { Img } from "@/components/ui/Img";
import { NotchedCard } from "@/components/ui/NotchedCard";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { ACTION_OF, ComingUp, type UpLine } from "@/components/yourhouses/ComingUp";
import { TODO_GROUP } from "@/config/todo";
import { useFormat } from "@/i18n/format";
import { checkoutHref } from "@/lib/checkout";
import { openVote } from "@/lib/crewVotes";
import { focusOfTask, stepHref } from "@/lib/houseTasks";
import { holds } from "@/lib/houses/rules";
import { useRooms } from "@/lib/houses/useRooms";
import { useCardTask } from "@/lib/needsYou";
import { shortNameOf, placeShortOf } from "@/lib/shortName";
import { crewInOf, crewThreadId, findUser, getCrewThread, paymentProgress, useStore } from "@/lib/store";
import type { ChatCard, Stay, User } from "@/lib/types";
import { cn, firstName, housePhotos } from "@/lib/utils";
import { PHOTO_BADGE } from "@/components/HouseCard";
import { areaStatusOf, managesHouse, upcomingOf, type AreaStatus } from "./AreaPanels";
import { ContactSimpuloButton } from "@/components/help/ContactSimpulo";
import { useHostTaskList } from "./ArcBefore";
import { CrewMenu } from "./CrewMenu";
import { PlaceCard } from "./HouseDesktop";
import { openRequestsOf } from "./HouseManageParts";

type Card = ChatCard;
const STATUS_DOT: Record<AreaStatus, string> = { planning: "bg-ink/30", confirmed: "bg-success", living: "bg-(--brand-action)", ended: "bg-ink/15" };
const DAY = 86_400_000;

export function HouseOverview({ stay, crew, today, now, crewList }: { stay: Stay; crew: User[]; today: string; now: string; /** The crew's full list (the Crew card's window) */ crewList: ReactNode }) {
  const t = useTranslations("houseArea");
  const tv = useTranslations("houseArea.view");
  const f = useFormat();
  const store = useStore();
  const pathname = usePathname();
  const me = store.currentUserId;
  const manages = managesHouse(stay, me);
  const status = areaStatusOf(stay, today);
  // Requests and waitlist requests – the same count as "Review {n} requests".
  const open = manages ? openRequestsOf(store, stay) : null;
  const requests = open ? open.requests.length + open.waitlistRequests.length : 0;
  return (
    <div data-house-overview className="page-grid flex flex-col gap-(--section-gap) pt-6">
      {/* Head: "‹ Your houses", the name, dates · place, the status capsule. */}
      <header className="flex flex-col gap-2">
        <Link href="/your-houses" className="inline-flex w-fit items-center gap-1 text-small font-semibold text-muted transition-colors hover:text-ink">
          <ChevronLeft aria-hidden className="size-4" />
          {tv("back")}
        </Link>
        <h1 className="text-h1 text-ink">{stay.title}</h1>
        <p className="flex flex-wrap items-center gap-3 text-body text-muted">
          <span>
            {f.stayDates(stay)} · {placeShortOf(stay)}
          </span>
          <span data-area-status={status} className="inline-flex items-center gap-1.5 rounded-full bg-(--fill) px-3 py-1 text-small font-semibold text-ink">
            <span aria-hidden className={cn("size-1.5 rounded-full", STATUS_DOT[status])} />
            {t(`status.${status}`)}
          </span>
          {/* Hosts ask Simpulo with this House attached (CLAUDE.md "Admin-Postfach"). */}
          {stay.hostId === me && <ContactSimpuloButton role="host" stayId={stay.id} className="ml-auto text-small" />}
        </p>
      </header>
      {/* Row 1 – one height, 1 · 2 · 1 on the 4-column grid. */}
      <div className="@container">
        <div data-area-row="1" className="grid gap-(--card-gap) split:grid-cols-4" style={{ "--card-h-standard": "calc((100cqw - 3 * var(--card-gap)) / 4 * 1.25)" } as CSSProperties}>
          <div className="min-w-0 split:h-(--card-h-standard)">
            <AreaHero stay={stay} today={today} />
          </div>
          <div className="min-h-0 min-w-0 split:col-span-2 split:h-(--card-h-standard)">
            <HouseComingUp stay={stay} today={today} now={now} />
          </div>
          <div className="min-h-0 min-w-0 split:h-(--card-h-standard)">
            <MoneyCard stay={stay} crew={crew} />
          </div>
        </div>
      </div>
      {/* Row 2 – four equal cards, one height. */}
      <div data-area-row="2" className="grid gap-(--card-gap) md:grid-cols-2 split:h-[clamp(240px,30dvh,320px)] split:grid-cols-4">
        <KeyInfoCard stay={stay} today={today} />
        <div className="flex min-h-[240px] flex-col split:min-h-0">
          <PlaceCard stay={stay} host={findUser(store, stay.hostId)} />
        </div>
        <CrewCard stay={stay} crew={crew} list={crewList} />
        <VotesCard stay={stay} today={today} />
      </div>
      {/* Host and co-host: "Requests {n}" (when there are any) · "Manage" beside the tab bar; guests none. */}
      {manages && (
        <PageActionCapsule
          path={pathname}
          label={tv("actions")}
          actions={[
            ...(requests > 0 ? [{ label: tv("requests", { count: requests }), icon: Inbox, href: `/houses/${stay.id}?tab=manage&focus=requests` }] : []),
            { label: tv("manage"), icon: SettingsIcon, href: `/houses/${stay.id}?tab=manage` },
          ]}
        />
      )}
    </div>
  );
}

/** The hero card: the House's picture, the notch with the host, the label (In {n} days · Happening now · Ended), name, dates, "Open chat". */
function AreaHero({ stay, today }: { stay: Stay; today: string }) {
  const t = useTranslations("houses.home.dash");
  const tv = useTranslations("houseArea.view");
  const f = useFormat();
  const store = useStore();
  const host = findUser(store, stay.hostId);
  const photo = housePhotos(stay, host)[0];
  const days = Math.round((Date.parse(stay.startDate) - Date.parse(today)) / DAY);
  const ended = stay.status === "completed" || today > stay.endDate;
  const label = ended ? tv("ended") : stay.startDate <= today ? t("hero.now") : days === 0 ? t("upNextToday") : t("hero.inDays", { days });
  // The House chat lives in Messages only.
  const chat = getCrewThread(store, stay.id) ? `/messages/${crewThreadId(stay.id)}` : "/messages";
  return (
    <NotchedCard className="aspect-4/5 w-full split:aspect-auto split:h-full" clipClassName="rounded-(--card-radius) bg-stage" tabKey={stay.id} tab={host ? <CardTab host={host} bg="var(--bg)" /> : null}>
      <div data-area-hero className="relative flex h-full flex-col justify-end">
        {photo && <Img src={photo} alt="" fill sizes="(min-width: 1100px) 25vw, 100vw" className="object-cover" />}
        <span aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_35%,rgba(12,10,9,0.78)_100%)]" />
        <span className={cn(PHOTO_BADGE, "absolute right-4 top-4")}>{label}</span>
        <span className="relative flex flex-col gap-1 p-5 pb-16">
          <span className="line-clamp-2 text-card-title text-on-image">{stay.title}</span>
          <span className="truncate text-small text-on-image/85">{f.stayDates(stay)}</span>
        </span>
      </div>
      <Link href={chat} className={cn(buttonStyles("cream", "sm"), "absolute bottom-5 left-5 z-10")}>
        {t("hero.openChat")}
      </Link>
    </NotchedCard>
  );
}

/** Coming up for this House only: its dates (moving in, the programme, the high point, moving out), its task, the host's tasks, open votes and costs. */
function HouseComingUp({ stay, today, now }: { stay: Stay; today: string; now: string }) {
  const td = useTranslations("houses.home.dash");
  const f = useFormat();
  const store = useStore();
  const me = store.currentUserId;
  const taskOf = useCardTask();
  const hostTasks = useHostTaskList(stay);
  const tt = useTranslations("house.before.tasks");
  const house = shortNameOf(stay);
  const lines: UpLine[] = [];
  // The House's own task (pay, requests, an invite, the booking …) – the same as on Your houses.
  const task = taskOf(stay, now);
  if (task)
    lines.push({
      key: `task-${task.kind}`,
      date: task.date,
      text: td(`todo.${task.kind}`, { count: task.count ?? 0 }),
      house,
      action: td(`coming.action.${ACTION_OF[task.kind]}`),
      kind: TODO_GROUP[task.kind] === "pay" ? "money" : TODO_GROUP[task.kind] === "decide" ? "decide" : "setup",
      href: task.kind === "pay" ? checkoutHref(stay, task.rest) : stepHref(stay, focusOfTask(task.kind)),
    });
  // The host's tasks before the House (check-in info, welcome, agreement, programme) – the open ones.
  if (stay.hostId === me)
    for (const h of hostTasks.tasks.filter((x) => !x.done))
      lines.push({ key: `host-${h.task.id}`, date: h.due !== null && h.due !== undefined ? new Date(h.due).toISOString() : undefined, text: tt(`items.${h.task.id}.title` as "items.checkIn.title"), house, action: td("coming.action.setUp"), kind: "setup", href: `/houses/${stay.id}?tab=manage` });
  // Votes in the chat with a deadline ahead and my vote missing; a shared cost I still owe.
  const thread = getCrewThread(store, stay.id);
  for (const m of thread?.messages ?? []) {
    const c = m.card;
    if (!c || !me) continue;
    if (c.kind === "poll" && c.deadline && Date.parse(c.deadline) > Date.parse(now) && !c.options.some((o) => o.votes.includes(me)))
      lines.push({ key: `poll-${m.id}`, date: c.deadline, text: c.question, house, action: td("coming.action.vote"), kind: "decide", href: `/messages/${thread!.id}` });
    if (c.kind === "cost" && c.paidBy !== me && !c.settled.includes(me)) {
      const part = c.split.find((x) => x.userId === me);
      if (part) lines.push({ key: `cost-${m.id}`, text: td("costTitle", { what: c.title }) + ` · ${f.price(part.amount, c.currency)}`, house, action: td("coming.action.pay"), kind: "money", href: `/messages/${thread!.id}` });
    }
  }
  // The dates ahead: moving in, the programme, the high point, moving out.
  for (const e of upcomingOf(stay, today)) lines.push({ key: `date-${e.key}`, date: e.date, text: e.kind === "in" ? td("coming.checkIn") : e.kind === "out" ? td("coming.moveOut") : e.title, house, kind: "date" });
  const sorted = lines.toSorted((a, b) => (a.date?.slice(0, 10) ?? "9999").localeCompare(b.date?.slice(0, 10) ?? "9999") || Number(Boolean(b.action)) - Number(Boolean(a.action)));
  return <ComingUp lines={sorted} now={now} />;
}

/** Money: "{x} of {y} paid" with faces (paid) and circles (open), "Shared costs €{x}", the host "Nudge {n}". */
function MoneyCard({ stay, crew }: { stay: Stay; crew: User[] }) {
  const t = useTranslations("houseArea.view");
  const f = useFormat();
  const store = useStore();
  const showToast = useToast();
  const thread = getCrewThread(store, stay.id);
  const cards = (thread?.messages ?? []).flatMap((m) => (m.card ? [{ m, card: m.card as Card }] : []));
  const rent = cards.findLast((c) => c.card.kind === "payment") as { m: (typeof cards)[number]["m"]; card: Extract<Card, { kind: "payment" }> } | undefined;
  const guests = crew.filter((u) => u.id !== stay.hostId);
  const isPaid = (id: string) => Boolean(rent?.card.paidIds?.includes(id)) || store.payments.some((p) => p.stayId === stay.id && p.userId === id && p.status === "paid");
  const paid = guests.filter((u) => isPaid(u.id));
  const open = guests.filter((u) => !isPaid(u.id));
  const progress = paymentProgress(store, stay.id);
  const total = guests.length || progress.count;
  const costs = cards.flatMap((c) => (c.card.kind === "cost" ? [c.card] : []));
  const costSum = costs.reduce((n, c) => n + c.amount, 0);
  const isHost = stay.hostId === store.currentUserId;
  return (
    <section aria-labelledby="area-money" data-area-money className={cn(CARD, "flex h-full min-h-0 flex-col gap-4")}>
      <h2 id="area-money" className="flex items-center gap-2.5 text-body font-semibold text-ink">
        <CardIcon icon={Wallet} tone="green" />
        {t("money")}
      </h2>
      <p className={cn("text-h3 tabular-nums", paid.length === 0 ? "text-muted" : "text-ink")}>{t("paidOf", { paid: paid.length, total })}</p>
      <span className="flex flex-wrap gap-1.5">
        {paid.map((u) => (
          <Avatar key={u.id} user={u} size="sm" />
        ))}
        {open.map((u) => (
          <span key={u.id} aria-label={firstName(u)} className="size-8 rounded-full border border-dashed border-ink/25" />
        ))}
      </span>
      <div className="mt-auto flex flex-col gap-3">
        <p className="text-body text-muted">
          {t("sharedCosts")} <span className={cn("tabular-nums", costSum > 0 ? "text-ink" : "text-muted")}>{f.price(costSum, costs[0]?.currency ?? stay.currency)}</span>
        </p>
        {isHost && rent && open.length > 0 && thread && (
          <button
            type="button"
            className="panel-cap w-fit"
            onClick={() => {
              store.nudgeCard(thread.id, rent.m.id, Object.fromEntries(open.map((u) => [u.id, f.price(rent.card.amountPerPerson, rent.card.currency)])));
              showToast(t("nudged", { count: open.length }));
            }}
          >
            {t("nudge", { count: open.length })}
          </button>
        )}
      </div>
    </section>
  );
}

/** Key info: the address, check-in and Wi-Fi – from the House being confirmed on (the host always). */
function KeyInfoCard({ stay, today }: { stay: Stay; today: string }) {
  const t = useTranslations("houseArea");
  const tv = useTranslations("houseArea.view");
  const store = useStore();
  const cards = (getCrewThread(store, stay.id)?.messages ?? []).flatMap((m) => (m.card ? [m.card as Card] : []));
  const checkin = cards.findLast((c) => c.kind === "checkin") as Extract<Card, { kind: "checkin" }> | undefined;
  const open = managesHouse(stay, store.currentUserId) || areaStatusOf(stay, today) !== "planning";
  const rows = [
    { label: tv("address"), value: checkin?.address || stay.practical?.address },
    { label: t("key.checkIn"), value: [checkin?.time, checkin?.access].filter(Boolean).join(" · ") || stay.practical?.checkIn },
    { label: t("key.wifi"), value: stay.practical?.wifi },
  ];
  return (
    <section aria-labelledby="area-key" data-area-key className={cn(CARD, "flex min-h-0 flex-col gap-4 overflow-hidden")}>
      <h2 id="area-key" className="flex items-center gap-2.5 text-body font-semibold text-ink">
        <CardIcon icon={KeyRound} tone="teal" />
        {t("cards.key")}
      </h2>
      {open ? (
        <dl className="flex flex-col gap-3">
          {rows.map((r) => (
            <div key={r.label}>
              <dt className="text-small text-muted">{r.label}</dt>
              <dd className={cn("truncate text-body", r.value ? "text-ink" : "text-muted")}>{r.value || t("key.notYet")}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-body text-muted">{t("key.later")}</p>
      )}
    </section>
  );
}

/** Crew: "{x} of {y} in", the faces, the rooms; a click opens the list in a window. Guests: "Leave House" in its "···". */
function CrewCard({ stay, crew, list }: { stay: Stay; crew: User[]; list: ReactNode }) {
  const t = useTranslations("houseArea");
  const tv = useTranslations("houseArea.view");
  const store = useStore();
  const [open, setOpen] = useState(false);
  const rooms = useRooms(stay);
  const roomOf = (id: string) => rooms.find((r) => r.stays.some((s) => s.personId === id && holds(s)))?.label;
  const isHost = stay.hostId === store.currentUserId;
  return (
    <section aria-labelledby="area-crew" data-area-crew className={cn(CARD, "relative flex min-h-0 flex-col gap-4 overflow-hidden")}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="area-crew" className="flex items-center gap-2.5 text-body font-semibold text-ink">
          <CardIcon icon={Users} tone="pink" />
          {t("cards.crew")}
        </h2>
        {!isHost && <CrewMenu stay={stay} afterLeaveHref="/your-houses" minimal />}
      </div>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-0 flex-1 flex-col gap-3 text-left transition-[filter] duration-150 hover:brightness-95">
        <span className="text-h3 text-ink">{t("crew.line", { in: crewInOf(store, stay), total: stay.spotsTotal })}</span>
        <span className="flex -space-x-2">
          {crew.slice(0, 7).map((u) => (
            <Avatar key={u.id} user={u} size="sm" className="ring-2 ring-surface" />
          ))}
        </span>
        <span className="line-clamp-2 text-small text-muted">{crew.flatMap((u) => (roomOf(u.id) ? [`${firstName(u)} · ${roomOf(u.id)}`] : [])).join(" · ") || t("crew.noRooms")}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={tv("crewTitle")}>
        {list}
      </Sheet>
    </section>
  );
}

/** Votes: the open ones on top (polls with time left, the crew's votes on the place and the dates), then "Decided:" question → result. */
function VotesCard({ stay, today }: { stay: Stay; today: string }) {
  const t = useTranslations("houseArea");
  const tv = useTranslations("houseArea.view");
  const store = useStore();
  const thread = getCrewThread(store, stay.id);
  const cards = (thread?.messages ?? []).flatMap((m) => (m.card ? [m.card as Card] : []));
  const nowIso = new Date(`${today}T12:00:00Z`).toISOString();
  const polls = cards.flatMap((c) => (c.kind === "poll" ? [c] : []));
  const winner = (p: Extract<Card, { kind: "poll" }>) => p.options.toSorted((a, b) => b.votes.length - a.votes.length)[0];
  const open = [...polls.filter((p) => !p.deadline || p.deadline > nowIso).map((p) => p.question), ...(openVote(stay, "accommodation") ? [tv("votePlace")] : []), ...(openVote(stay, "dates") ? [tv("voteDates")] : [])];
  const decided = [
    ...polls.filter((p) => p.deadline && p.deadline <= nowIso && winner(p)?.votes.length).map((p) => ({ q: p.question, a: winner(p)!.label })),
    ...cards.flatMap((c) => (c.kind === "place" && c.picked ? [{ q: t("decisions.place"), a: c.title }] : [])),
    ...(stay.agreement?.confirmedAt ? [{ q: t("decisions.agreement"), a: t("decisions.confirmed") }] : []),
  ];
  return (
    <section aria-labelledby="area-votes" data-area-votes className={cn(CARD, "flex min-h-0 flex-col gap-3 overflow-hidden")}>
      <h2 id="area-votes" className="flex items-center gap-2.5 text-body font-semibold text-ink">
        <CardIcon icon={Vote} tone="blue" />
        {tv("votes")}
      </h2>
      {open.length === 0 && decided.length === 0 && <p className="text-body text-muted">{tv("noVotes")}</p>}
      {open.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {open.slice(0, 3).map((q) => (
            <li key={q}>
              <Link href={thread ? `/messages/${thread.id}` : "/messages"} className="block truncate text-body text-ink transition-[filter] duration-150 hover:brightness-75">
                {q}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {decided.length > 0 && (
        <div className="flex min-h-0 flex-col gap-1.5">
          <p className="text-small font-semibold text-muted">{tv("decided")}</p>
          <ul className="flex flex-col gap-1">
            {decided.slice(-3).map((d) => (
              <li key={d.q} className="truncate text-small text-ink">
                {d.q} → {d.a}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
