"use client";

// The round's three tasks (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"), from Your houses › To-dos:
//   · startCheck – a week before the start, fewer confirmed rooms than needed: start anyway (the host covers the gap) or cancel and refund;
//   · handover – four weeks before the end: "Keep the House going?" – extend myself · pass the keys · end;
//   · nextHost – the person the keys were passed to: "Become the next host" (the landlord agreed, the new end, the rent, who stays).
// The next round opens at once (store.startNextRound). Mock: nothing is paid or refunded beyond what closeStay already does.
import { useTranslations } from "next-intl";
import { useState } from "react";
import { HOUSE_RULES } from "@/config/houses";
import { Button } from "@/components/ui/ActionButton";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { ModalFooter, Sheet } from "@/components/ui/Sheet";
import { Avatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { formInput } from "@/components/form/FormLayout";
import { useFormat } from "@/i18n/format";
import { roomsOf } from "@/lib/houses/rules";
import { confirmedRoomsOf, crewAtEnd, minRoomsOf } from "@/lib/houses/rounds";
import { hostGap, rentPerMonthOf } from "@/lib/houses/pricing";
import { findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { publicName } from "@/config/privacy";

export type RoundTask = { kind: "startCheck" | "handover" | "nextHost"; stay: Stay };

const plusDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export function RoundTaskSheet({ task, onClose }: { task: RoundTask | null; onClose: () => void }) {
  const t = useTranslations("house.rounds");
  return (
    <Sheet open={task !== null} onClose={onClose} title={task ? t(`${task.kind === "nextHost" ? "next" : task.kind}.title`) : ""}>
      {task?.kind === "startCheck" && <StartCheck stay={task.stay} onDone={onClose} />}
      {task?.kind === "handover" && <Handover stay={task.stay} onDone={onClose} />}
      {task?.kind === "nextHost" && <NextRound stay={task.stay} onDone={onClose} asked />}
    </Sheet>
  );
}

function StartCheck({ stay, onDone }: { stay: Stay; onDone: () => void }) {
  const t = useTranslations("house.rounds.startCheck");
  const store = useStore();
  const f = useFormat();
  const rooms = roomsOf(stay, store.joinRequests);
  const gap = Math.round(hostGap(stay, rooms));
  return (
    <div className="flex flex-col gap-5">
      <p className="text-body text-muted">{t("text", { count: confirmedRoomsOf(stay, rooms), min: minRoomsOf(stay), date: f.day(stay.startDate) })}</p>
      <p className="text-small text-muted">{t("gap", { amount: f.price(gap, stay.currency) })}</p>
      <ModalFooter onCancel={onDone}>
        <span className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => { store.closeStay(stay.id); onDone(); }}>{t("cancel")}</Button>
          <Button onClick={() => { store.decideStart(stay.id); onDone(); }}>{t("anyway")}</Button>
        </span>
      </ModalFooter>
    </div>
  );
}

function Handover({ stay, onDone }: { stay: Stay; onDone: () => void }) {
  const t = useTranslations("house.rounds.handover");
  const store = useStore();
  const showToast = useToast();
  const [way, setWay] = useState<"extend" | "pass" | "end" | null>(null);
  const [toId, setToId] = useState<string | null>(null);
  const crew = crewAtEnd(stay, roomsOf(stay, store.joinRequests));
  if (way === "extend") return <NextRound stay={stay} onDone={onDone} />;
  return (
    <div className="flex flex-col gap-5">
      <p className="text-body text-muted">{t("text")}</p>
      <div className="flex flex-wrap gap-2">
        {(["extend", "pass", "end"] as const).map((w) => (
          <PanelCapsule key={w} on={way === w} onClick={() => setWay(w)} disabled={w === "pass" && crew.length === 0}>
            {t(`ways.${w}`)}
          </PanelCapsule>
        ))}
      </div>
      {way === "pass" && (
        <ul className="flex flex-col gap-2">
          {crew.map((id) => {
            const user = findUser(store, id);
            return (
              <li key={id}>
                <PanelCapsule on={toId === id} onClick={() => setToId(id)} className="gap-2">
                  {user && <Avatar user={user} size="xs" />}
                  {user ? publicName(user, store.currentUserId) : id}
                </PanelCapsule>
              </li>
            );
          })}
        </ul>
      )}
      {way && <p className="text-small text-muted">{t(`hint.${way}`)}</p>}
      <ModalFooter onCancel={onDone}>
        <Button
          disabled={!way || (way === "pass" && !toId)}
          onClick={() => {
            if (way === "pass" && toId) {
              store.decideHandover(stay.id, "pass", toId);
              showToast(t("asked", { name: publicName(findUser(store, toId) ?? { id: "", name: "" }, store.currentUserId) }));
            } else if (way === "end") store.decideHandover(stay.id, "end");
            onDone();
          }}
        >
          {t("confirm")}
        </Button>
      </ModalFooter>
    </div>
  );
}

/** The next round: the landlord agreed (required), the new end, the rent per month, who stays on. By the host (extend) or the one asked. */
function NextRound({ stay, onDone, asked = false }: { stay: Stay; onDone: () => void; asked?: boolean }) {
  const t = useTranslations("house.rounds.next");
  const store = useStore();
  const showToast = useToast();
  const rooms = roomsOf(stay, store.joinRequests);
  const [agreed, setAgreed] = useState(false);
  const [end, setEnd] = useState(plusDays(stay.endDate, 60));
  const [rent, setRent] = useState(String(Math.round(rentPerMonthOf(stay, rooms))));
  const crew = crewAtEnd(stay, rooms).filter((id) => id !== store.currentUserId);
  const [keep, setKeep] = useState<string[]>([]);
  const rentNum = Number(rent);
  const ok = agreed && end >= plusDays(stay.endDate, HOUSE_RULES.minStayDays) && rentNum > 0;
  return (
    <div className="flex flex-col gap-5">
      <p className="text-body text-muted">{asked ? t("askedText", { name: publicName(findUser(store, stay.hostId) ?? { id: "", name: "" }, store.currentUserId) }) : t("text")}</p>
      <label className="flex items-start gap-3 text-body text-ink">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-4 accent-(--text)" />
        {t("landlord")}
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-small text-muted">
          {t("until")}
          <input type="date" value={end} min={plusDays(stay.endDate, HOUSE_RULES.minStayDays)} onChange={(e) => e.target.value && setEnd(e.target.value)} className={formInput} />
        </label>
        <label className="flex flex-col gap-1.5 text-small text-muted">
          {t("rent", { currency: stay.currency })}
          <input type="number" inputMode="numeric" min={1} value={rent} onChange={(e) => setRent(e.target.value)} className={formInput} />
        </label>
      </div>
      {crew.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-small font-semibold text-ink">{t("staying")}</p>
          <div className="flex flex-wrap gap-2">
            {crew.map((id) => {
              const user = findUser(store, id);
              const on = keep.includes(id);
              return (
                <PanelCapsule key={id} on={on} onClick={() => setKeep((k) => (on ? k.filter((x) => x !== id) : [...k, id]))} className="gap-2">
                  {user && <Avatar user={user} size="xs" />}
                  {user ? publicName(user, store.currentUserId) : id}
                </PanelCapsule>
              );
            })}
          </div>
          <p className="text-small text-muted">{t("stayingHint")}</p>
        </div>
      )}
      <ModalFooter onCancel={asked ? () => { store.declineHandover(stay.id); onDone(); } : onDone} cancelLabel={asked ? t("decline") : undefined}>
        <Button
          disabled={!ok}
          onClick={() => {
            store.startNextRound(stay.id, { endDate: end, rentPerMonth: rentNum, keep });
            showToast(t("opened"));
            onDone();
          }}
        >
          {asked ? t("accept") : t("open")}
        </Button>
      </ModalFooter>
    </div>
  );
}
