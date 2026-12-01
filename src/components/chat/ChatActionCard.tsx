"use client";

import { Check, ClipboardList, CreditCard, Home, Vote, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CardIcon, type CardTone } from "@/components/ui/CardIcon";
import { Img } from "@/components/ui/Img";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useFormat } from "@/i18n/format";
import { findUser, useStore } from "@/lib/store";
import type { ChatCard, Message, Thread } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";
import { ChatCardSheet } from "./ChatCardSheet";

const KIND: Record<ChatCard["kind"], { icon: LucideIcon; tone: CardTone }> = {
  place: { icon: Home, tone: "orange" },
  poll: { icon: Vote, tone: "blue" },
  payment: { icon: CreditCard, tone: "green" },
  checkin: { icon: ClipboardList, tone: "gray" },
};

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
export function ChatActionCard({ thread, message, mine, nested = false }: { thread: Thread; message: Message; mine: boolean; nested?: boolean }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const card = message.card!;
  const sender = message.senderId === "system" ? null : findUser(store, message.senderId);
  const { icon, tone } = KIND[card.kind];
  const counters = card.kind === "place" && !nested ? thread.messages.filter((m) => m.card?.kind === "place" && m.card.parentId === message.id) : [];
  return (
    <div data-action-card={card.kind} className={cn("flex flex-col gap-2", nested ? "mt-2 ml-6" : cn("my-(--msg-gap-group) w-[min(460px,60%)] max-md:w-[85%]", mine ? "ml-auto" : "ml-10"))}>
      {/* ONE surface for the whole card (CLAUDE.md "Aktions-Karten eigene Fläche"): a faint blue (Ocean: a faint violet), the inner parts white;
          only the icon square carries the kind's colour; every word in the primary text colour. */}
      <section className={cn("action-card overflow-hidden rounded-2xl text-ink", card.kind === "place" && card.notPicked && "opacity-60")}>
        <header className="flex items-center gap-2.5 px-4 pb-1 pt-3">
          <CardIcon icon={icon} tone={tone} />
          <span className="text-body font-semibold">{t(`kind.${card.kind}`)}</span>
          <span className="truncate text-small text-ink">{sender ? t("by", { name: firstName(sender) }) : t("bySimpulo")}</span>
        </header>
        <div className="flex flex-col gap-3 p-4">
        {card.kind === "place" && <PlaceBody thread={thread} message={message} card={card} />}
        {card.kind === "poll" && <PollBody thread={thread} message={message} card={card} />}
        {card.kind === "payment" && <PaymentBody thread={thread} card={card} />}
        {card.kind === "checkin" && <CheckinBody thread={thread} message={message} card={card} />}
        </div>
      </section>
      {counters.map((m) => (
        <ChatActionCard key={m.id} thread={thread} message={m} mine={m.senderId === store.currentUserId} nested />
      ))}
    </div>
  );
}

function useStayOf(thread: Thread) {
  const store = useStore();
  return store.stays.find((s) => s.id === thread.houseId);
}

function PlaceBody({ thread, message, card }: { thread: Thread; message: Message; card: Extract<ChatCard, { kind: "place" }> }) {
  const t = useTranslations("messages.thread.cards");
  const f = useFormat();
  const store = useStore();
  const stay = useStayOf(thread);
  const me = store.currentUserId ?? "";
  const [suggesting, setSuggesting] = useState(false);
  const agreed = card.agreedBy.includes(me);
  const isHost = stay?.hostId === me;
  const decided = card.picked || card.notPicked;
  return (
    <>
      <a href={card.url} target="_blank" rel="noopener noreferrer" className="flex gap-3 rounded-xl bg-(--action-card-inner) p-2 hover:opacity-85">
        {card.image && (
          <span className="relative block size-16 shrink-0 overflow-hidden rounded-xl bg-surface-2">
            <Img src={card.image} alt="" fill sizes="64px" className="object-cover" />
          </span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-body font-semibold">{card.title}</span>
          <span className="block truncate text-small text-ink">{card.domain} ↗</span>
          {card.pricePerPerson != null && <span className="block text-small text-ink">{t("place.perPerson", { price: f.price(card.pricePerPerson, card.currency ?? stay?.currency ?? "EUR") })}</span>}
        </span>
      </a>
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
                {/* The result as a bar in the option. */}
                <span aria-hidden className="absolute inset-y-0 left-0 bg-ink/10" style={{ width: `${(o.votes.length / total) * 100}%` }} />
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

function PaymentBody({ thread, card }: { thread: Thread; card: Extract<ChatCard, { kind: "payment" }> }) {
  const t = useTranslations("messages.thread.cards");
  const f = useFormat();
  const store = useStore();
  const stay = useStayOf(thread);
  const me = store.currentUserId ?? "";
  // The House's payments – the same as the overview's Money card.
  const payments = store.payments.filter((p) => p.stayId === thread.houseId);
  const paid = payments.filter((p) => p.status === "paid").map((p) => p.userId);
  const open = payments.filter((p) => p.status !== "paid").map((p) => p.userId);
  const mineOpen = open.includes(me);
  const amount = f.price(card.amountPerPerson, card.currency);
  return (
    <>
      <p className="text-body">
        <span className="font-semibold">{t("payment.perPerson", { amount })}</span>
        <span className="text-ink"> · {t("payment.due", { date: f.day(card.deadline) })}</span>
      </p>
      {mineOpen && stay && (
        <div className="flex">
          <Link href={`/houses/${stay.id}?focus=pay`} className="panel-cap" data-on="">
            {t("payment.pay", { amount })}
          </Link>
        </div>
      )}
      <div className="flex flex-col gap-1 text-small text-ink">
        <p className="flex items-center gap-2">
          <Faces ids={paid} />
          {t("payment.paid", { paid: paid.length, total: payments.length })}
        </p>
        {open.length > 0 && (
          <p className="flex items-center gap-2">
            <Faces ids={open} />
            {t("payment.open", { count: open.length })}
          </p>
        )}
      </div>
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

