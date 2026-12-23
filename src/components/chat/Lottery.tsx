"use client";

// The draw in the House chat (CLAUDE.md "Zimmer-Logik vereinfacht") – only for a House whose rooms are picked on site (an outside link: no
// Simpulo Place, no room plan). Everyone pays the same price – no room-price vote, no adjustment after move-in. Every member may act; the
// host has no extra rights. The same components in the web, the installed app and the desktop layout (pinned under the chat head).
//   1 "Who picks first?": LOTTERY_OPENS_DAYS_BEFORE days before move-in – Draw · We'll sort it out ourselves. One "Draw" is enough; only
//     when ALL choose "ourselves" there's no draw; LOTTERY_TIMEOUT_H after the first answer it draws by itself. Fisher–Yates with
//     crypto.getRandomValues.
//   2 On arrival: "I take: <room>" in the drawn order, each room once; the next one is notified.
// TODO(backend): the draw runs in a Cloud Function.
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BedDouble, Shuffle } from "lucide-react";
import { LOTTERY_TIMEOUT_H } from "@/config/policies";
import { fisherYates, lotteryApplies, lotteryDue, lotteryPhase, nextPicker, pickingOpen } from "@/lib/lottery";
import { getCrew, roomCountOf, useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import type { ChatCard, Stay } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";
import { CardIcon } from "@/components/ui/CardIcon";
import { PanelCapsule } from "@/components/ui/PanelCapsule";

/** How long the names shuffle before the order shows (reduced motion: none). */
const SHUFFLE_MS = 1200;

/** The pinned part under the chat head: the draw, then room picking – whichever fits the moment. */
export function HouseRoomsPinned({ stay }: { stay: Stay }) {
  const store = useStore();
  const now = useNow();
  const crew = getCrew(store, stay).map((u) => u.id);
  const me = store.currentUserId;
  if (now === null || !me || !crew.includes(me) || !lotteryApplies(stay, crew.length)) return null;
  return (
    <div className="flex flex-col gap-2">
      <LotteryPanel stay={stay} />
      {pickingOpen(stay, now) && <RoomPickPanel stay={stay} />}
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

/** On arrival: "I take: <room>" in the drawn order (or freely, when everyone sorts it out) – one room per spot, the same price for all. */
function RoomPickPanel({ stay }: { stay: Stay }) {
  const t = useTranslations("messages.thread.cards.roomPrices");
  const store = useStore();
  const crew = getCrew(store, stay);
  const ids = crew.map((u) => u.id);
  const me = store.currentUserId!;
  const names = Array.from({ length: roomCountOf(stay) }, (_, i) => t("roomName", { n: i + 1 }));
  const picks = stay.roomPicks ?? {};
  const turn = nextPicker(stay, ids);
  const mine = picks[me];
  const takenBy = (i: number) => crew.find((u) => picks[u.id] === i);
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
    </section>
  );
}
