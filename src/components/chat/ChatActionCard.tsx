"use client";

import { priceForMember } from "@/lib/pricing";
import { PlacePreview } from "@/components/ui/PlacePreview";
import { lifestyleOf } from "@/lib/houseModel";
import { Check, ChevronRight, ClipboardList, CreditCard, Home, HousePlus, Receipt, ShieldCheck, Shuffle, Sparkles, Users, Vote, type LucideIcon } from "lucide-react";
import { hubHref, type HubTab } from "@/lib/houseTasks";
import Link from "next/link";
import { inviteHref } from "@/components/create/model";
import { withEntry } from "@/config/open-house-entries";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useToast } from "@/components/ui/Toast";
import { CardIcon, type CardTone } from "@/components/ui/CardIcon";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { SimpuloAvatar } from "./SimpuloAvatar";
import { LotteryResult } from "./Lottery";
import { useFormat } from "@/i18n/format";
import { useFormatMoney } from "@/lib/formatMoney";
import { findUser, useStore } from "@/lib/store";
import type { ChatCard, Message, Stay, Thread } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";
import { ChatCardSheet } from "./ChatCardSheet";
import { checkoutHref } from "@/lib/checkout";
import { rentStatus } from "@/lib/payments/money";
import { useHouseMoney } from "@/lib/payments/money/useHouseMoney";
import { tierOf } from "@/lib/payments/money/client";
import { useRoomFactors } from "@/lib/houses/useRoomFactors";
import { clockNow } from "@/lib/clock";
import { memberIndex, membersOf, missed } from "@/lib/groupRequest";

/** A card's ONE main button (CLAUDE.md "System-Karten leichter"): black with light words (dark mode the action colours); disabled 40 %. */
const CARD_PRIMARY = "press inline-flex h-10 w-fit items-center justify-center rounded-full bg-(--action-bg) px-4 text-body font-semibold text-(--action-text) disabled:opacity-40 aria-disabled:opacity-40";

export const KIND: Record<ChatCard["kind"], { icon: LucideIcon; tone: CardTone }> = {
  place: { icon: Home, tone: "orange" },
  poll: { icon: Vote, tone: "blue" },
  payment: { icon: CreditCard, tone: "green" },
  // Colour with meaning (CLAUDE.md "Messages: … dunkel"): money green, votes blue, places orange, check-in teal.
  cost: { icon: Receipt, tone: "green" },
  checkin: { icon: ClipboardList, tone: "teal" },
  deposit: { icon: ShieldCheck, tone: "green" },
  plan: { icon: HousePlus, tone: "orange" },
  notice: { icon: Sparkles, tone: "orange" },
  joinRequest: { icon: Home, tone: "orange" },
  task: { icon: ClipboardList, tone: "gray" },
  lottery: { icon: Shuffle, tone: "blue" },
  spots: { icon: Users, tone: "orange" },
};

/** The House page's tab a card belongs to (CLAUDE.md "Zentrale House-Seite"): "Open in House ›" under it in a House chat. */
const HUB_TAB: Partial<Record<ChatCard["kind"], HubTab>> = { payment: "money", poll: "plan", task: "plan", checkin: "place", place: "place" };

/** A few faces in a row – who agreed, voted, paid. */
function Faces({ ids }: { ids: string[] }) {
  const store = useStore();
  const people = ids.flatMap((id) => findUser(store, id) ?? []).slice(0, 5);
  if (people.length === 0) return null;
  return (
    <span className="flex shrink-0 -space-x-1.5">
      {people.map((u) => (
        <PersonPhoto key={u.id} src={u.photos[0]} alt={firstName(u)} size={20} className="size-5 ring-2 ring-(--action-card-bg)" />
      ))}
    </span>
  );
}

/**
 * One action card in the chat (CLAUDE.md "Chat-Karten"): white (the chat colour never tints it), radius 16, in the bubbles' column (at most
 * 60 % wide), the sender's side. On top the symbol square, the kind and the sender; the content; the action capsules; a status line (who
 * agreed / voted / paid / got it). It changes in place – a vote is no new message.
 */
export function ChatActionCard(props: { thread: Thread; message: Message; mine: boolean; nested?: boolean }) {
  // A join request (CLAUDE.md "Entscheidungen nur in Manage"): a light status card – never Confirm/Decline here.
  if (props.message.card?.kind === "joinRequest") return <JoinRequestCard requestId={props.message.card.requestId} />;
  return <ActionCard {...props} />;
}

function ActionCard({ thread, message, mine, nested = false }: { thread: Thread; message: Message; mine: boolean; nested?: boolean }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const card = message.card!;
  const f = useFormat();
  const stay = store.stays.find((s) => s.id === thread.houseId);
  const sender = message.senderId === "system" ? null : findUser(store, message.senderId);
  const { icon, tone } = KIND[card.kind];
  const counters = card.kind === "place" && !nested ? thread.messages.filter((m) => m.card?.kind === "place" && m.card.parentId === message.id) : [];
  return (
    // Left in the stream (CLAUDE.md "Messages: Simpulo-Mitteilungen und Aktions-Karten dunkel"), whoever sent it – a card, not a bubble.
    <div data-action-card={card.kind} data-mine={mine || undefined} className={cn("flex flex-col gap-2", nested ? "mt-2 ml-6" : "my-(--msg-gap-group) ml-10 w-[min(520px,70%)] max-md:w-[85%]")}>
      {/* The dark card (the dark band's ground, radius 24): the head with the kind's coloured square, the title, "by Simpulo" / the name and
          the time; the words light; colour only with meaning (money green, the leading option orange). */}
      {/* CLAUDE.md "Messages – Kopfzeile, ausklappbare Leiste, System-Karten leichter": a light card (.chat-card – the tile tokens), the head
          like a person's message: the S avatar (Simpulo) or the creator's avatar, the name, the time; under it the kind with its small
          coloured icon – status colour only there and in the progress bars. */}
      <section className={cn("chat-card overflow-hidden text-ink", card.kind === "place" && card.notPicked && "opacity-60")}>
        <header className="flex flex-col gap-2 px-4 pb-1 pt-3">
          <span className="flex items-center gap-2">
            {sender ? <PersonPhoto src={sender.photos[0]} alt="" name={sender.name} size={24} className="size-6" /> : <SimpuloAvatar size={24} />}
            <span className="truncate text-small font-semibold text-ink">{sender ? firstName(sender) : t("simpuloName")}</span>
            <span className="ml-auto shrink-0 text-small tabular-nums text-muted">{f.time(message.createdAt)}</span>
          </span>
          <span className="flex items-center gap-2">
            <CardIcon icon={icon} tone={tone} />
            {/* Rent says which time: "Rent · Mar 1–31" (the House's dates; without a House the month). */}
            <span className="text-body font-semibold">{card.kind === "payment" ? t("payment.title", { period: stay ? f.stayDates(stay) : monthName(card.month ?? card.deadline.slice(0, 7)) }) : t(`kind.${card.kind}`)}</span>
          </span>
        </header>
        <div className="flex flex-col gap-3 p-4">
        {card.kind === "place" && <PlaceBody thread={thread} message={message} card={card} />}
        {card.kind === "poll" && <PollBody thread={thread} message={message} card={card} />}
        {card.kind === "payment" && <RentBody thread={thread} message={message} card={card} />}
        {card.kind === "cost" && <CostBody thread={thread} message={message} card={card} />}
        {card.kind === "checkin" && <CheckinBody thread={thread} message={message} card={card} />}
        {card.kind === "deposit" && <DepositBody card={card} />}
        {card.kind === "plan" && <PlanBody thread={thread} message={message} card={card} />}
        {card.kind === "notice" && <NoticeBody card={card} />}
        {card.kind === "task" && stay && <TaskBody stay={stay} card={card} />}
        {card.kind === "lottery" && stay && <LotteryResult stay={stay} card={card} />}
        {card.kind === "spots" && <SpotsBody card={card} />}
        {/* A House chat's payment, vote and task cards lead to their tab on the House page. */}
        {stay && thread.type === "house" && HUB_TAB[card.kind] && !nested && (
          <Link href={hubHref(stay, HUB_TAB[card.kind]!)} data-open-in-house className="inline-flex w-fit items-center gap-1 text-small font-semibold text-ink hover:underline">
            {t("openInHouse")}
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        )}
        </div>
      </section>
      {counters.map((m) => (
        <ChatActionCard key={m.id} thread={thread} message={m} mine={m.senderId === store.currentUserId} nested />
      ))}
    </div>
  );
}

/** The host added or removed a free spot: the new price per person (in the viewer's currency, "≈" when converted) and the count. */
function SpotsBody({ card }: { card: Extract<ChatCard, { kind: "spots" }> }) {
  const t = useTranslations("messages.thread.cards.spots");
  const fm = useFormatMoney();
  const price = card.price === null ? "–" : fm.money(card.price, card.currency);
  return (
    <div className="flex flex-col gap-1">
      <p className="text-body font-semibold text-ink">{t(card.change, { price: price.startsWith("≈") ? price : `≈ ${price}` })}</p>
      <p className="text-small text-muted">{t("total", { count: card.total })}</p>
    </div>
  );
}

/** A crew to-do: its title and where it stands (read live from the House's tasks). */
function TaskBody({ stay, card }: { stay: Stay; card: Extract<ChatCard, { kind: "task" }> }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const task = (stay.tasks ?? []).find((x) => x.id === card.taskId);
  const who = task?.assigneeId ? findUser(store, task.assigneeId) : undefined;
  return (
    <div className="flex flex-col gap-1">
      <p className={cn("text-body text-ink", task?.done && "line-through opacity-70")}>{task?.title ?? card.title}</p>
      <p className="text-small text-muted">{task?.done ? t("taskDone") : who ? t("taskTaken", { name: firstName(who) }) : t("taskOpen")}</p>
    </div>
  );
}

function useStayOf(thread: Thread) {
  const store = useStore();
  return store.stays.find((s) => s.id === thread.houseId);
}

function PlaceBody({ thread, message, card }: { thread: Thread; message: Message; card: Extract<ChatCard, { kind: "place" }> }) {
  const fm = useFormatMoney();
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const stay = useStayOf(thread);
  const me = store.currentUserId ?? "";
  const [suggesting, setSuggesting] = useState(false);
  const agreed = card.agreedBy.includes(me);
  const isHost = stay?.hostId === me;
  const decided = card.picked || card.notPicked;
  return (
    <>
      {/* The one Place preview (CLAUDE.md "Link-Vorschau für Unterkunfts-Links"), from what the proposal stored. */}
      <PlacePreview
        url={card.url}
        preview={{ title: card.title, imageUrl: card.image ?? "", domain: card.domain }}
        where={stay ? { city: stay.city, region: stay.region } : undefined}
        lifestyle={stay ? lifestyleOf(stay) : ""}
        footer={card.pricePerPerson != null ? <span className="text-small text-ink">{t("place.perPerson", { price: fm.money(stay ? priceForMember(stay, null, card.pricePerPerson).total : card.pricePerPerson, card.currency ?? stay?.currency ?? "EUR") })}</span> : undefined}
      />
      {card.note && <p className="text-body text-ink">{card.note}</p>}
      {card.picked && <p className="text-small font-semibold text-ink">✓ {t("place.picked")}</p>}
      {card.notPicked && <p className="text-small text-ink">{t("place.notPicked")}</p>}
      {!decided && (
        <div className="flex flex-wrap gap-2">
          <PanelCapsule on={agreed} aria-pressed={agreed} onClick={() => store.updateChatCard(thread.id, message.id, { ...card, agreedBy: agreed ? card.agreedBy.filter((id) => id !== me) : [...card.agreedBy, me] })}>
            {t("place.agree")}
          </PanelCapsule>
          {!card.parentId && <PanelCapsule onClick={() => setSuggesting(true)}>{t("place.suggest")}</PanelCapsule>}
          {isHost && <PanelCapsule onClick={() => store.pickPlace(thread.id, message.id)}>{t("place.pick")}</PanelCapsule>}
        </div>
      )}
      <p className="flex items-center gap-2 text-small text-ink">
        <Faces ids={card.agreedBy} />
        {t("place.agreed", { count: card.agreedBy.length })}
      </p>
      <ChatCardSheet kind="place" threadId={thread.id} parentId={message.id} open={suggesting} onClose={() => setSuggesting(false)} />
    </>
  );
}

function PollBody({ thread, message, card }: { thread: Thread; message: Message; card: Extract<ChatCard, { kind: "poll" }> }) {
  const t = useTranslations("messages.thread.cards");
  const f = useFormat();
  const store = useStore();
  const me = store.currentUserId ?? "";
  const voters = new Set(card.options.flatMap((o) => o.votes));
  const total = Math.max(1, ...card.options.map((o) => o.votes.length));
  const top = Math.max(...card.options.map((o) => o.votes.length));
  const leading = new Set(top > 0 ? card.options.filter((o) => o.votes.length === top).map((o) => o.id) : []);
  const closed = Boolean(card.deadline && card.deadline < new Date().toISOString());
  const vote = (id: string) => {
    const options = card.options.map((o) => {
      const has = o.votes.includes(me);
      if (o.id === id) return { ...o, votes: has ? o.votes.filter((v) => v !== me) : [...o.votes, me] };
      return card.multi ? o : { ...o, votes: o.votes.filter((v) => v !== me) };
    });
    store.updateChatCard(thread.id, message.id, { ...card, options });
  };
  return (
    <>
      <p className="text-body font-semibold">{card.question}</p>
      <ul className="flex flex-col gap-2">
        {card.options.map((o) => {
          const mineVote = o.votes.includes(me);
          return (
            <li key={o.id}>
              <button
                type="button"
                disabled={closed}
                onClick={() => vote(o.id)}
                aria-pressed={mineVote}
                className={cn("relative flex min-h-10 w-full items-center gap-2 overflow-hidden rounded-xl bg-(--action-card-inner) px-3 text-left text-body transition-opacity hover:opacity-85 disabled:hover:opacity-100", mineVote && "font-semibold")}
              >
                {/* The result as a bar in the option: the leading option orange, the others light grey (colour only with meaning). */}
                <span aria-hidden className={cn("absolute inset-y-0 left-0", leading.has(o.id) ? "bg-ink/25" : "bg-ink/12")} style={{ width: `${(o.votes.length / total) * 100}%` }} />
                <span className="relative flex-1 truncate">{o.label}</span>
                {mineVote && <Check aria-hidden className="relative size-4" />}
                <span className="relative tabular-nums text-small text-ink">{o.votes.length}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-small text-ink">
        {t("poll.votes", { count: voters.size })}
        {card.multi && ` · ${t("poll.multi")}`}
        {card.deadline && ` · ${closed ? t("poll.closed") : t("poll.closes", { date: f.day(card.deadline) })}`}
      </p>
    </>
  );
}

/** One person of a payment card: the face, the name ("You" for the reader), ✓ Paid or Open (with what they owe). */
function PayRow({ userId, paid, owes }: { userId: string; paid: boolean; owes?: string }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const user = findUser(store, userId);
  const me = store.currentUserId;
  return (
    <li className="flex min-w-0 items-center gap-2.5 text-small">
      <PersonPhoto src={user?.photos[0]} alt="" name={user?.name} size={24} className="size-6 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-ink">{userId === me ? t("payment.you") : user ? firstName(user) : userId}</span>
      {paid ? (
        <span className="inline-flex shrink-0 items-center gap-1 font-medium text-ink">
          <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
          {t("payment.paidMark")}
        </span>
      ) : (
        <span className="shrink-0 text-muted">{owes ? t("cost.owes", { amount: owes }) : t("payment.openMark")}</span>
      )}
    </li>
  );
}

/** The list of a payment card – folded to one line "Everyone paid ✓" once nobody's open; a click opens it again. */
function PayList({ rows, done, doneLabel }: { rows: ReactNode; done: boolean; doneLabel: string }) {
  const t = useTranslations("messages.thread.cards");
  const [open, setOpen] = useState(false);
  if (done && !open)
    return (
      <button type="button" onClick={() => setOpen(true)} aria-expanded={false} className="flex w-full items-center justify-between rounded-xl bg-(--action-card-inner) px-3 py-2 text-left text-small font-semibold text-ink">
        {doneLabel}
        <span className="font-normal text-muted">{t("payment.showList")}</span>
      </button>
    );
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2 rounded-xl bg-(--action-card-inner) p-3">{rows}</ul>
      {done && (
        <button type="button" onClick={() => setOpen(false)} className="self-start text-small text-muted hover:text-ink">
          {t("payment.hideList")}
        </button>
      )}
    </div>
  );
}

const DAY_MS = 86_400_000;
/** "December" – the UI's words (English), the month of "YYYY-MM". */
const monthName = (ym: string) => new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(new Date(`${ym.slice(0, 7)}-15T00:00:00Z`));
const nudgedRecently = (at?: string) => Boolean(at && Date.now() - Date.parse(at) < DAY_MS);

/**
 * Rent (CLAUDE.md "Payment-Karte als Status-Karte"), from Simpulo: "{x} of {y} paid · due …", a progress bar, everyone (the reader "You")
 * with ✓ Paid / Open. The reader open: "Pay €…" (the payment flow); paid: "All set for you ✓"; the host: "Nudge {n} people" (once in 24 h,
 * then grey "Nudged …"). It follows the House's payments live; all paid, it folds to "Everyone paid ✓".
 */
/**
 * Simpulo's card after a deposit (CLAUDE.md "Bezahlen im Stripe-Testmodus"): the payer sees the amount and the rest's day, the crew only that
 * the spot is secured – what someone paid stays theirs.
 */
function DepositBody({ card }: { card: Extract<ChatCard, { kind: "deposit" }> }) {
  const fm = useFormatMoney();
  const t = useTranslations("messages.thread.cards.deposit");
  const f = useFormat();
  const store = useStore();
  const mine = card.userId === store.currentUserId;
  const user = findUser(store, card.userId);
  const name = user ? firstName(user) : "";
  return <p className="text-body text-ink">{mine ? t("you", { amount: fm.money(card.amount, card.currency), date: f.day(card.restOn) }) : t("other", { name })}</p>;
}

/** Rent: how many paid of everyone but the host – the same count as the card (for the chat's info column, "Pinned"). */
export function useRentPaidCount(thread: Thread, card: Extract<ChatCard, { kind: "payment" }>) {
  const store = useStore();
  const stay = useStayOf(thread);
  const money = useHouseMoney(stay);
  const factors = useRoomFactors();
  const people = thread.participantIds.filter((id) => id !== stay?.hostId);
  const today = new Date(clockNow()).toISOString().slice(0, 10);
  const paid = people.filter((id) => (card.paidIds ?? []).includes(id) || rentStatus(money, id, card.amountPerPerson, stay ? tierOf(stay, id, store.joinRequests, factors) : undefined, today).paid);
  return { paid: paid.length, total: people.length };
}

function RentBody({ thread, message, card }: { thread: Thread; message: Message; card: Extract<ChatCard, { kind: "payment" }> }) {
  const fm = useFormatMoney();
  const t = useTranslations("messages.thread.cards");
  const f = useFormat();
  const store = useStore();
  const showToast = useToast();
  const stay = useStayOf(thread);
  const me = store.currentUserId ?? "";
  const isHost = stay?.hostId === me;
  // Who pays rent: everyone in the House but the host (who passes it on). Paid or open from the House's ledger (HouseMoney, CLAUDE.md
  // "Geld im House-Chat"); the mock's fixed states (paidIds) count as paid too.
  const money = useHouseMoney(stay);
  const people = thread.participantIds.filter((id) => id !== stay?.hostId);
  const factors = useRoomFactors();
  const statusOf = (id: string) => rentStatus(money, id, card.amountPerPerson, stay ? tierOf(stay, id, store.joinRequests, factors) : undefined, new Date(clockNow()).toISOString().slice(0, 10));
  const isPaid = (id: string) => (card.paidIds ?? []).includes(id) || statusOf(id).paid;
  const paid = people.filter(isPaid);
  const open = people.filter((id) => !isPaid(id));
  const mine = statusOf(me);
  const currency = money?.state.plan.currency ?? card.currency;
  const amount = fm.money(mine.due || card.amountPerPerson, currency);
  const nudged = nudgedRecently(card.nudgedAt);
  return (
    <>
      <p className="text-body text-ink">{t("payment.status", { paid: paid.length, total: people.length, deadline: t("payment.dueOn", { date: f.day(card.deadline) }) })}</p>
      <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-ink/8">
        <span className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${people.length ? (paid.length / people.length) * 100 : 0}%`, backgroundColor: "var(--card-icon-green)" }} />
      </span>
      <PayList done={open.length === 0} doneLabel={t("payment.everyonePaid")} rows={people.map((id) => <PayRow key={id} userId={id} paid={isPaid(id)} />)} />
      <div className="flex">
        {isHost ? (
          open.length > 0 &&
          (nudged ? (
            <span className="panel-cap pointer-events-none opacity-60">{t("payment.nudged", { time: f.time(card.nudgedAt!) })}</span>
          ) : (
            <button
              type="button"
              className="panel-cap"
              onClick={() => {
                store.nudgeCard(thread.id, message.id, Object.fromEntries(open.map((id) => [id, fm.money(statusOf(id).due || card.amountPerPerson, currency)])));
                showToast(t("payment.nudgedToast", { count: open.length }));
              }}
            >
              {t("payment.nudge", { count: open.length })}
            </button>
          ))
        ) : people.includes(me) && !isPaid(me) && stay ? (
          <Link href={checkoutHref(stay, mine.rest)} className={CARD_PRIMARY}>
            {t("payment.pay", { amount })}
          </Link>
        ) : people.includes(me) ? (
          <span className="text-small font-semibold text-ink">{t("payment.allSet")}</span>
        ) : null}
      </div>
    </>
  );
}

/**
 * A shared cost (CLAUDE.md "Payment-Karte als Status-Karte"): "{Name} paid €x · you owe €y", the same list, "Mark as paid" for the reader who
 * owes (the money moves outside Simpulo – the card only keeps track), "Nudge" for its maker. All settled: folded to one line.
 */
function CostBody({ thread, message, card }: { thread: Thread; message: Message; card: Extract<ChatCard, { kind: "cost" }> }) {
  const fm = useFormatMoney();
  const t = useTranslations("messages.thread.cards");
  const f = useFormat();
  const store = useStore();
  const showToast = useToast();
  const me = store.currentUserId ?? "";
  const payer = findUser(store, card.paidBy);
  const isSettled = (id: string) => id === card.paidBy || card.settled.includes(id);
  const open = card.split.filter((x) => !isSettled(x.userId));
  const mine = card.split.find((x) => x.userId === me);
  const money = (n: number) => fm.money(n, card.currency);
  const nudged = nudgedRecently(card.nudgedAt);
  const maker = message.senderId === me;
  return (
    <>
      <p className="text-body font-semibold text-ink">{card.title}</p>
      <p className="text-body text-ink">
        {card.paidBy === me ? t("cost.youPaid", { amount: money(card.amount) }) : t("cost.line", { name: payer ? firstName(payer) : "", amount: money(card.amount) })}
        {mine && !isSettled(me) && <span className="font-semibold"> · {t("cost.youOwe", { amount: money(mine.amount) })}</span>}
      </p>
      <PayList done={open.length === 0} doneLabel={t("cost.everyoneSettled")} rows={card.split.map((x) => <PayRow key={x.userId} userId={x.userId} paid={isSettled(x.userId)} owes={money(x.amount)} />)} />
      <div className="flex flex-wrap gap-2">
        {mine && !isSettled(me) && (
          <button type="button" className={CARD_PRIMARY} onClick={() => store.updateChatCard(thread.id, message.id, { ...card, settled: [...card.settled, me] })}>
            {t("cost.markPaid")}
          </button>
        )}
        {maker &&
          open.length > 0 &&
          (nudged ? (
            <span className="panel-cap pointer-events-none opacity-60">{t("payment.nudged", { time: f.time(card.nudgedAt!) })}</span>
          ) : (
            <button
              type="button"
              className="panel-cap"
              onClick={() => {
                store.nudgeCard(thread.id, message.id, Object.fromEntries(open.map((x) => [x.userId, money(x.amount)])));
                showToast(t("payment.nudgedToast", { count: open.length }));
              }}
            >
              {t("payment.nudge", { count: open.length })}
            </button>
          ))}
      </div>
      <p className="text-small text-muted">{t("cost.outside")}</p>
    </>
  );
}

function CheckinBody({ thread, message, card }: { thread: Thread; message: Message; card: Extract<ChatCard, { kind: "checkin" }> }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const stay = useStayOf(thread);
  const me = store.currentUserId ?? "";
  const got = card.gotIt.includes(me);
  const rows: Array<[string, string | undefined]> = [
    [t("checkin.address"), card.address],
    [t("checkin.time"), card.time],
    [t("checkin.access"), card.access],
    [t("checkin.bring"), card.bring],
  ];
  return (
    <>
      <dl className="flex flex-col gap-2 rounded-xl bg-(--action-card-inner) p-3">
        {rows
          .filter(([, v]) => v)
          .map(([label, value]) => (
            <div key={label}>
              <dt className="text-small text-ink">{label}</dt>
              <dd className="whitespace-pre-line text-body">{value}</dd>
            </div>
          ))}
      </dl>
      {stay?.hostId !== me && (
        <div className="flex">
          <PanelCapsule on={got} aria-pressed={got} onClick={() => store.updateChatCard(thread.id, message.id, { ...card, gotIt: got ? card.gotIt.filter((id) => id !== me) : [...card.gotIt, me] })}>
            {t("checkin.gotIt")}
          </PanelCapsule>
        </div>
      )}
      <p className="flex items-center gap-2 text-small text-ink">
        <Faces ids={card.gotIt} />
        {t("checkin.gotCount", { count: card.gotIt.length })}
      </p>
    </>
  );
}


/**
 * "Plan a House together" (CLAUDE.md "Direktnachrichten"): "{Name} wants to plan a House with you", the place and month if given; the other
 * person answers "I'm in" or "Not now". After "I'm in" the sender opens the House – Open a House with them invited (Fill your House) and the
 * place and month; the sender is the host.
 */
function PlanBody({ thread, message, card }: { thread: Thread; message: Message; card: Extract<ChatCard, { kind: "plan" }> }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const me = store.currentUserId ?? "";
  const sender = findUser(store, message.senderId);
  const otherId = thread.participantIds.find((id) => id !== message.senderId) ?? "";
  const other = findUser(store, otherId);
  const mineToAnswer = me === otherId && !card.answer;
  const where = [card.place, card.month ? monthName(card.month) : null].filter(Boolean).join(" · ");
  const openHref = withEntry(`${inviteHref(otherId)}${card.place ? `&city=${encodeURIComponent(card.place)}` : ""}${card.month ? `&month=${card.month}` : ""}`, "planWith");
  return (
    <div data-plan-card={card.answer ?? "open"} className="flex flex-col gap-3">
      <p className="text-body font-semibold">{me === message.senderId ? t("plan.titleMine", { name: other ? firstName(other) : "" }) : t("plan.title", { name: sender ? firstName(sender) : "" })}</p>
      {where && <p className="text-small text-ink">{where}</p>}
      {mineToAnswer ? (
        <div className="flex gap-2">
          <button type="button" onClick={() => store.updateChatCard(thread.id, message.id, { ...card, answer: "in" })} className={CARD_PRIMARY}>
            {t("plan.in")}
          </button>
          <button type="button" onClick={() => store.updateChatCard(thread.id, message.id, { ...card, answer: "notNow" })} className="panel-cap">
            {t("plan.notNow")}
          </button>
        </div>
      ) : card.answer === "in" ? (
        <>
          <p className="text-small font-semibold text-ink">{t("plan.yes", { name: other ? firstName(other) : "" })}</p>
          {me === message.senderId && (
            <Link href={openHref} className={CARD_PRIMARY}>
              {t("plan.open")}
            </Link>
          )}
          {me === otherId && <p className="text-small text-ink">{t("plan.yesOther", { name: sender ? firstName(sender) : "" })}</p>}
        </>
      ) : card.answer === "notNow" ? (
        <p className="text-small text-ink">{t("plan.notNowDone", { name: other ? firstName(other) : "" })}</p>
      ) : (
        <p className="text-small text-ink">{t("plan.waiting", { name: other ? firstName(other) : "" })}</p>
      )}
    </div>
  );
}

/** A Simpulo notice about your plans (CLAUDE.md "Benachrichtigungen bei Intent-Treffern"): one line, one button – "See group", "See House"
 *  or "Update plan". Only month + place. */
function NoticeBody({ card }: { card: Extract<ChatCard, { kind: "notice" }> }) {
  const t = useTranslations("messages.thread.cards.notice");
  const action = card.notice === "group" ? "seeGroup" : card.notice === "house" ? "seeHouse" : "updatePlan";
  return (
    <div className="flex flex-col gap-3">
      <p className="text-body text-ink">{t(card.notice, { where: card.where, month: card.month, count: card.count ?? 0, size: card.size ?? 0 })}</p>
      <Link href={card.href} className="w-fit rounded-full bg-(--action-bg) px-4 py-2 text-body font-semibold text-(--action-text) transition-opacity hover:opacity-90">
        {t(action)}
      </Link>
    </div>
  );
}

/**
 * A join request in the chat (CLAUDE.md "Entscheidungen nur in Manage"): the Rent card's shape, light and neutral – 🏠, "{name} wants to join
 * {House} with you", the dates, the faces (the unconfirmed as "?"), "Review in Manage →" (straight to the request there). Once decided in
 * Manage: the outcome ("✓ You're in", "Declined", "Expired") and no button. Read live from the request.
 */
function JoinRequestCard({ requestId }: { requestId: string }) {
  const t = useTranslations("joinRequestCard");
  const store = useStore();
  const f = useFormat();
  const me = store.currentUserId;
  const request = store.joinRequests.find((r) => r.id === requestId);
  const stay = request ? store.stays.find((s) => s.id === request.stayId) : undefined;
  const requester = request ? findUser(store, request.userId) : undefined;
  const mineIndex = request && me ? memberIndex(request, { userId: me }) : -1;
  const member = request && mineIndex > 0 ? request.members![mineIndex] : undefined;
  const status = !request || !member
    ? "unknown"
    : member.status === "confirmed"
      ? "in"
      : member.status === "declined" || request.status === "declined"
        ? "declined"
        : missed(member, request, clockNow()) || request.status === "expired"
          ? "expired"
          : "open";
  return (
    <div data-join-request-card className="my-(--msg-gap-group) ml-10 w-[min(520px,70%)] max-md:w-[85%]">
      <section className="flex flex-col gap-3 rounded-[24px] bg-(--surface) p-4 text-ink shadow-(--shadow-card)">
        {!request || !stay || !requester ? (
          <p className="text-body text-muted">{t("unknown")}</p>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-(--fill) text-body">🏠</span>
              <div className="min-w-0">
                <p className="text-body font-semibold">{t("title", { name: firstName(requester), house: stay.title })}</p>
                <p className="text-small text-muted">{f.stayDates(stay)}</p>
              </div>
            </div>
            <div className="flex -space-x-2">
              {membersOf(request).map((m, i) => {
                const user = m.userId ? findUser(store, m.userId) : undefined;
                return user && m.status === "confirmed" ? (
                  <PersonPhoto key={user.id} src={user.photos[0]} alt={user.name} name={user.name} size={28} className="size-7 ring-2 ring-(--surface)" />
                ) : (
                  <span key={m.userId ?? m.inviteToken ?? i} className="grid size-7 place-items-center rounded-full bg-(--fill) text-small text-muted ring-2 ring-(--surface)">
                    ?
                  </span>
                );
              })}
            </div>
            {status === "open" ? (
              <Link href={`/you?invite=${request.id}#invite-${request.id}`} className="w-fit rounded-full bg-(--action-bg) px-4 py-2 text-body font-semibold text-(--action-text) transition-opacity hover:opacity-90">
                {t("review")}
              </Link>
            ) : (
              <p className={cn("text-body font-semibold", status === "in" ? "text-success" : "text-muted")}>{t(status)}</p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
