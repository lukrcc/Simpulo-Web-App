"use client";

// Rooms, prices and the draw in the House chat (CLAUDE.md "Preise, Zimmer & Los") – only for a House whose rooms are picked on site (an
// outside link: no Simpulo Place, no room plan). Every member may act; the host has no extra rights. The same components in the web, the
// installed app and the desktop layout (pinned under the chat head; the cards in the stream).
//   1 "Rooms & prices" (optional): once the House is full, until move-in – − / = / + per room, the total stays exact (lib/rooms.ts);
//     "Suggest to the group" posts a card; it holds only when EVERYONE agrees, a newer proposal replaces it.
//   2 "Who picks first?": after the agreement, at the latest LOTTERY_OPENS_DAYS_BEFORE days before move-in – Draw · We'll sort it out
//     ourselves (only if all choose it); starts when all answered or after LOTTERY_TIMEOUT_H. Fisher–Yates with crypto.getRandomValues.
//   3 On arrival: "I take: <room>" in the drawn order, each room once; the next one is notified.
//   4 Adjustment: within 24 h of move-in the difference to the base price is charged or refunded (mock status only).
// TODO(backend): the draw, the agreement and the adjustment run in Cloud Functions; the charge and refund via Stripe.
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BedDouble, Minus, Plus, Shuffle } from "lucide-react";
import { LOTTERY_TIMEOUT_H } from "@/config/policies";
import { fisherYates, lotteryApplies, lotteryDue, lotteryPhase, nextPicker, pickingOpen } from "@/lib/lottery";
import { basePrice, quickPick, roomPricesFor, type RoomAdjust } from "@/lib/rooms";
import { agreedRoomsOf, getCrew, houseTotalOf, roomCountOf, useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import { useFormatMoney } from "@/lib/formatMoney";
import type { ChatCard, Message, Stay } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";
import { CardIcon } from "@/components/ui/CardIcon";
import { PanelCapsule } from "@/components/ui/PanelCapsule";

/** How long the names shuffle before the order shows (reduced motion: none). */
const SHUFFLE_MS = 1200;
const DAY = 86_400_000;

/** The pinned part under the chat head: the room-price editor, the draw, room picking – whichever fits the moment. */
export function HouseRoomsPinned({ stay }: { stay: Stay }) {
  const store = useStore();
  const now = useNow();
  const crew = getCrew(store, stay).map((u) => u.id);
  const me = store.currentUserId;
  if (now === null || !me || !crew.includes(me) || !lotteryApplies(stay, crew.length)) return null;
  const start = Date.parse(`${stay.startDate}T00:00:00`);
  const full = crew.length >= stay.spotsTotal;
  return (
    <div className="flex flex-col gap-2">
      {full && now < start && <RoomPricesEditor stay={stay} />}
      <LotteryPanel stay={stay} />
      {pickingOpen(stay, now) && <RoomPickPanel stay={stay} now={now} />}
    </div>
  );
}

/** "Rooms & prices": a closed line that opens the editor (re-openable until move-in). */
function RoomPricesEditor({ stay }: { stay: Stay }) {
  const t = useTranslations("messages.thread.cards.roomPrices");
  const store = useStore();
  const fm = useFormatMoney();
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState<string[]>(() => Array.from({ length: stay.spotsTotal }, (_, i) => t("roomName", { n: i + 1 })));
  const [adjust, setAdjust] = useState<RoomAdjust[]>(() => quickPick("equal", stay.spotsTotal));
  const [renaming, setRenaming] = useState<number | null>(null);
  const total = houseTotalOf(stay);
  if (!total) return null;
  const prices = roomPricesFor(total, adjust);
  const setCount = (n: number) => {
    const count = Math.max(1, Math.min(12, n));
    setNames((xs) => Array.from({ length: count }, (_, i) => xs[i] ?? t("roomName", { n: i + 1 })));
    setAdjust((xs) => Array.from({ length: count }, (_, i) => xs[i] ?? 0));
  };
  const head = (
    <span className="flex items-center gap-2">
      <CardIcon icon={BedDouble} tone="green" />
      <span className="text-body font-semibold">{t("title")}</span>
    </span>
  );
  if (!open)
    return (
      <section data-room-prices className="chat-card flex items-center justify-between gap-3 px-4 py-3 text-ink">
        {head}
        <PanelCapsule onClick={() => setOpen(true)}>{t("open")}</PanelCapsule>
      </section>
    );
  return (
    <section data-room-prices className="chat-card flex max-h-[60dvh] flex-col gap-3 overflow-y-auto p-4 text-ink">
      <span className="flex items-center justify-between gap-2">
        {head}
        <button type="button" onClick={() => setOpen(false)} className="text-small font-semibold text-muted hover:text-ink">
          {t("close")}
        </button>
      </span>
      <p className="text-small text-muted">{t("intro")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-small font-semibold">{t("rooms")}</span>
        <span className="inline-flex items-center gap-2">
          <button type="button" aria-label="−" onClick={() => setCount(names.length - 1)} className="grid size-8 place-items-center rounded-full bg-(--fill) hover:bg-ink/10">
            <Minus aria-hidden className="size-4" />
          </button>
          <span className="w-6 text-center tabular-nums">{names.length}</span>
          <button type="button" aria-label="+" onClick={() => setCount(names.length + 1)} className="grid size-8 place-items-center rounded-full bg-(--fill) hover:bg-ink/10">
            <Plus aria-hidden className="size-4" />
          </button>
        </span>
        <span className="flex gap-1.5">
          <PanelCapsule on={adjust.every((a) => a === 0)} onClick={() => setAdjust(quickPick("equal", names.length))}>{t("allEqual")}</PanelCapsule>
          <PanelCapsule on={adjust.join() === quickPick("oneBetter", names.length).join()} onClick={() => setAdjust(quickPick("oneBetter", names.length))}>{t("oneBetter")}</PanelCapsule>
        </span>
      </div>
      <ul className="flex flex-col gap-2">
        {names.map((name, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">
            {renaming === i ? (
              <input
                autoFocus
                value={name}
                onChange={(e) => setNames((xs) => xs.map((x, j) => (j === i ? e.target.value.slice(0, 30) : x)))}
                onBlur={() => setRenaming(null)}
                onKeyDown={(e) => e.key === "Enter" && setRenaming(null)}
                className="h-9 min-w-0 flex-1 rounded-full bg-(--create-field) px-3 text-body text-ink outline-none focus-visible:ring-[1.5px] focus-visible:ring-ink"
              />
            ) : (
              <button type="button" onClick={() => setRenaming(i)} aria-label={t("rename", { name })} className="min-w-0 flex-1 truncate text-left text-body hover:underline">
                {name}
              </button>
            )}
            <span className="flex gap-1">
              {([-1, 0, 1] as const).map((a) => (
                <PanelCapsule key={a} on={adjust[i] === a} onClick={() => setAdjust((xs) => xs.map((x, j) => (j === i ? a : x)))} aria-label={t(a < 0 ? "cheaper" : a > 0 ? "better" : "equal")}>
                  {a < 0 ? "−" : a > 0 ? "+" : "="}
                </PanelCapsule>
              ))}
            </span>
            <span className="w-24 text-right text-body font-semibold tabular-nums">{fm.money(prices[i], stay.currency)}</span>
          </li>
        ))}
      </ul>
      <p className="text-small text-muted">{t("total", { total: fm.money(prices.reduce((a, b) => a + b, 0), stay.currency) })}</p>
      <button
        type="button"
        onClick={() => {
          store.proposeRooms(stay.id, names, adjust);
          setOpen(false);
        }}
        className="h-10 w-fit rounded-full bg-(--action-bg) px-5 text-body font-semibold text-(--action-text)"
      >
        {t("propose")}
      </button>
    </section>
  );
}

/** A proposal in the stream: names and prices, Agree / Not this, who agreed. */
export function RoomPricesBody({ stay, message, card }: { stay: Stay; message: Message; card: Extract<ChatCard, { kind: "roomPrices" }> }) {
  const t = useTranslations("messages.thread.cards.roomPrices");
  const store = useStore();
  const fm = useFormatMoney();
  const crew = getCrew(store, stay);
  const me = store.currentUserId;
  const all = crew.length > 0 && crew.every((u) => card.agreed.includes(u.id));
  const no = card.declined.map((id) => crew.find((u) => u.id === id)).filter(Boolean);
  return (
    <div className={cn("flex flex-col gap-2", card.replaced && "opacity-60")}>
      <ul className="flex flex-col gap-1">
        {card.names.map((name, i) => (
          <li key={i} className="flex justify-between gap-3 text-body">
            <span className="min-w-0 truncate">{name}</span>
            <span className="shrink-0 font-semibold tabular-nums">{fm.money(card.prices[i], stay.currency)}</span>
          </li>
        ))}
      </ul>
      {card.replaced ? (
        <p className="text-small text-muted">{t("replaced")}</p>
      ) : all ? (
        <p className="text-small font-semibold">{t("agreedAll")}</p>
      ) : (
        <>
          <p className="text-small text-muted">{t("status", { agreed: card.agreed.length, total: crew.length })}</p>
          {no[0] && <p className="text-small text-muted">{t("declinedBy", { name: firstName(no[0]) })}</p>}
          {me && crew.some((u) => u.id === me) && (
            <span className="flex gap-2">
              <PanelCapsule on={card.agreed.includes(me)} onClick={() => store.answerRooms(stay.id, message.id, true)}>{t("agree")}</PanelCapsule>
              <PanelCapsule on={card.declined.includes(me)} onClick={() => store.answerRooms(stay.id, message.id, false)}>{t("decline")}</PanelCapsule>
            </span>
          )}
        </>
      )}
    </div>
  );
}

/** "Who picks first?" – Draw · We'll sort it out ourselves; the draw itself (a short shuffle) when due. */
function LotteryPanel({ stay }: { stay: Stay }) {
  const t = useTranslations("messages.thread.cards.lottery");
  const store = useStore();
  const now = useNow();
  const crew = getCrew(store, stay);
  const ids = crew.map((u) => u.id);
  const me = store.currentUserId;
  const [shuffling, setShuffling] = useState<string[] | null>(null);
  const started = useRef(false);
  const due = now !== null && lotteryDue(stay, ids, now);
  const { drawLottery } = store;

  useEffect(() => {
    if (!due || started.current) return;
    started.current = true;
    const order = fisherYates(ids);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const everyoneSelf = ids.every((id) => stay.lottery?.choices[id] === "self");
    if (reduce || everyoneSelf) {
      drawLottery(stay.id, order);
      return;
    }
    let tick = 0;
    const timer = window.setInterval(() => {
      tick += 1;
      // Only the look – the saved order is the crypto one above.
      setShuffling(fisherYates(ids, Math.random));
      if (tick * 120 >= SHUFFLE_MS) {
        window.clearInterval(timer);
        setShuffling(null);
        drawLottery(stay.id, order);
      }
    }, 120);
    return () => window.clearInterval(timer);
    // ids come from the store each render; the draw only starts once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due, drawLottery, stay.id]);

  if (now === null || !me) return null;
  if (lotteryPhase(stay, now) !== "waiting" && !shuffling) return null;
  const choices = stay.lottery?.choices ?? {};
  const mine = choices[me];
  const nameOf = (id: string) => firstName(crew.find((u) => u.id === id) ?? { name: "" });

  return (
    <section data-lottery className="chat-card flex flex-col gap-3 p-4 text-ink">
      <span className="flex items-center gap-2">
        <CardIcon icon={Shuffle} tone="blue" />
        <span className="text-body font-semibold">{t("title")}</span>
      </span>
      {shuffling ? (
        <div aria-live="polite" className="flex flex-col gap-1">
          <p className="text-small text-muted">{t("drawing")}</p>
          <ol className="flex flex-wrap gap-1.5">
            {shuffling.map((id) => (
              <li key={id} className="rounded-full bg-(--fill) px-3 py-1 text-small font-medium">
                {nameOf(id)}
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <>
          <p className="text-small text-muted">{t("text", { hours: LOTTERY_TIMEOUT_H })}</p>
          <div className="flex flex-wrap items-center gap-2">
            <PanelCapsule on={mine === "draw"} onClick={() => !mine && store.lotteryChoose(stay.id, "draw")}>{t("draw")}</PanelCapsule>
            <PanelCapsule on={mine === "self"} onClick={() => !mine && store.lotteryChoose(stay.id, "self")}>{t("self")}</PanelCapsule>
            <span className="text-small tabular-nums text-muted">{t("answered", { count: Object.keys(choices).filter((id) => ids.includes(id)).length, total: ids.length })}</span>
          </div>
        </>
      )}
    </section>
  );
}

/** Simpulo's card with the drawn order (or "you sort it out") – and the re-draw, only if everyone agrees. No room rotation. */
export function LotteryResult({ stay, card }: { stay: Stay; card: Extract<ChatCard, { kind: "lottery" }> }) {
  const t = useTranslations("messages.thread.cards.lottery");
  const store = useStore();
  const crew = getCrew(store, stay);
  const ids = crew.map((u) => u.id);
  const me = store.currentUserId;
  const current = stay.lottery?.drawnAt !== undefined && (stay.lottery.order ?? []).join() === card.order.join();
  const redraw = stay.lottery?.redraw ?? [];
  const allAgree = ids.length > 0 && ids.every((id) => redraw.includes(id));
  const noPicks = !stay.roomPicks || Object.keys(stay.roomPicks).length === 0;
  const { drawLottery } = store;
  const drawn = useRef(false);
  useEffect(() => {
    if (!current || !allAgree || drawn.current || card.order.length === 0) return;
    drawn.current = true;
    drawLottery(stay.id, fisherYates(ids));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, allAgree, drawLottery, stay.id]);
  const nameOf = (id: string) => firstName(store.users.find((u) => u.id === id) ?? { name: "" });
  if (card.order.length === 0) return <p className="text-body text-ink">{t("selfResult")}</p>;
  return (
    <div className={cn("flex flex-col gap-2", !current && "opacity-60")}>
      <p className="text-small text-muted">{t("result")}</p>
      <ol className="flex flex-col gap-1">
        {card.order.map((id, i) => (
          <li key={id} className="text-body text-ink">
            {i === 0 ? t("line", { n: i + 1, name: nameOf(id) }) : t("lineNext", { n: i + 1, name: nameOf(id) })}
          </li>
        ))}
      </ol>
      {current && noPicks && me && ids.includes(me) && (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <PanelCapsule on={redraw.includes(me)} onClick={() => store.lotteryRedraw(stay.id)}>
            {redraw.includes(me) ? t("redrawTake") : t("redraw")}
          </PanelCapsule>
          {redraw.length > 0 && <span className="text-small text-muted">{t("redrawCount", { count: redraw.length, total: ids.length })}</span>}
        </div>
      )}
    </div>
  );
}

/** On arrival: "I take: <room>" in the drawn order; after picking, the adjustment to the base price (mock status). */
function RoomPickPanel({ stay, now }: { stay: Stay; now: number }) {
  const t = useTranslations("messages.thread.cards.roomPrices");
  const store = useStore();
  const fm = useFormatMoney();
  const crew = getCrew(store, stay);
  const ids = crew.map((u) => u.id);
  const me = store.currentUserId!;
  const deal = agreedRoomsOf(store, stay);
  const count = roomCountOf(store, stay);
  const names = deal?.names ?? Array.from({ length: count }, (_, i) => t("roomName", { n: i + 1 }));
  const picks = stay.roomPicks ?? {};
  const turn = nextPicker(stay, ids);
  const mine = picks[me];
  const takenBy = (i: number) => crew.find((u) => picks[u.id] === i);
  // The adjustment (CLAUDE.md "Preise, Zimmer & Los" › 5): the agreed room price minus the base price – within 24 h of move-in. The sum stays
  // the same; the host's payout doesn't change. Mock status only. TODO(backend): Cloud Function + Stripe charge/refund.
  const total = houseTotalOf(stay);
  const base = me === stay.hostId ? total - basePrice(total, stay.spotsTotal) * (stay.spotsTotal - 1) : basePrice(total, stay.spotsTotal);
  const diff = deal && mine !== undefined ? deal.prices[mine] - base : 0;
  const inWindow = now < Date.parse(`${stay.startDate}T00:00:00`) + DAY;
  return (
    <section data-room-pick className="chat-card flex flex-col gap-3 p-4 text-ink">
      <span className="flex items-center gap-2">
        <CardIcon icon={BedDouble} tone="green" />
        <span className="text-body font-semibold">{t("pickTitle")}</span>
      </span>
      <p className="text-small text-muted">{turn ? (turn === me ? t("yourTurn") : t("waitTurn", { name: firstName(crew.find((u) => u.id === turn) ?? { name: "" }) })) : stay.lottery?.mode === "self" ? t("pickFree") : t("pickHint")}</p>
      <ul className="flex flex-wrap gap-2">
        {names.map((name, i) => {
          const owner = takenBy(i);
          const canTake = mine === undefined && !owner && (!turn || turn === me);
          return (
            <li key={i}>
              {owner ? (
                <span className={cn("inline-flex h-10 items-center rounded-full px-4 text-small", owner.id === me ? "bg-ink text-inverse" : "bg-(--fill) text-muted")}>
                  {owner.id === me ? t("yours", { room: name }) : `${name} · ${t("takenBy", { name: firstName(owner) })}`}
                </span>
              ) : (
                <PanelCapsule disabled={!canTake} onClick={() => canTake && store.pickRoom(stay.id, i)}>
                  {t("take", { room: name })}
                </PanelCapsule>
              )}
            </li>
          );
        })}
      </ul>
      {mine !== undefined && inWindow && (
        <p className="text-small font-semibold">{deal && diff !== 0 ? t("adjust", { amount: `${diff > 0 ? "+" : "−"}${fm.money(Math.abs(diff), stay.currency)}` }) : t("adjustNone")}</p>
      )}
    </section>
  );
}
