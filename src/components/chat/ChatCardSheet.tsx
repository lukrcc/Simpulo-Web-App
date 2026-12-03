"use client";

import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/ActionButton";
import { Input, Textarea } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { useLinkPreview } from "@/lib/useLinkPreview";
import { PlacePreview } from "@/components/ui/PlacePreview";
import { lifestyleOf } from "@/lib/houseModel";
import { useStore } from "@/lib/store";
import type { ChatCard } from "@/lib/types";
import { cn } from "@/lib/utils";

export type ChatCardKind = ChatCard["kind"];

/**
 * The short form behind "+" (CLAUDE.md "Chat-Karten"): one sheet per kind – a place (link → preview, price per person, note; `parentId`: a
 * counter-proposal), a poll (question, 2–6 options, single/multiple, a deadline), a shared cost (what, how much, who paid, split with whom –
 * equally or individually) and the check-in
 * info (address, time, access, what to bring – it also fills Plan › Practical). Sending adds the card to the chat.
 */
export function ChatCardSheet({ kind, threadId, parentId, open, onClose }: { kind: ChatCardKind; threadId: string; parentId?: string; open: boolean; onClose: () => void }) {
  const t = useTranslations("messages.thread.cards");
  return (
    <Sheet open={open} onClose={onClose} title={parentId ? t("place.suggest") : t(`new.${kind}`)}>
      {open && (kind === "place" ? <PlaceForm threadId={threadId} parentId={parentId} onDone={onClose} /> : kind === "poll" ? <PollForm threadId={threadId} onDone={onClose} /> : kind === "cost" ? <CostForm threadId={threadId} onDone={onClose} /> : kind === "plan" ? <PlanForm threadId={threadId} onDone={onClose} /> : <CheckinForm threadId={threadId} onDone={onClose} />)}
    </Sheet>
  );
}

const label = "flex flex-col gap-1.5 text-small text-muted";

function PlaceForm({ threadId, parentId, onDone }: { threadId: string; parentId?: string; onDone: () => void }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const stay = useHouseOf(threadId);
  const [url, setUrl] = useState("");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const valid = /^https?:\/\/\S+\.\S+/.test(url.trim());
  // The one Place preview (CLAUDE.md "Link-Vorschau"): read through the same hook as the House page and Open a House.
  const preview = useLinkPreview(valid ? url.trim() : null);
  const send = () => {
    if (!preview) return;
    const n = Number(price);
    store.sendChatCard(threadId, {
      kind: "place",
      url: url.trim(),
      title: preview.title,
      image: preview.imageUrl,
      domain: preview.domain,
      ...(price && Number.isFinite(n) && n > 0 ? { pricePerPerson: n, currency: stay?.currency } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      agreedBy: [],
      ...(parentId ? { parentId } : {}),
    });
    onDone();
  };
  return (
    <div className="flex flex-col gap-4">
      <label className={label}>
        {t("place.link")}
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" inputMode="url" autoFocus />
      </label>
      {valid && <PlacePreview url={url.trim()} preview={preview} where={stay ? { city: stay.city, region: stay.region } : undefined} lifestyle={stay ? lifestyleOf(stay) : ""} />}
      <label className={label}>
        {t("place.price", { currency: stay?.currency ?? "EUR" })}
        <Input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" />
      </label>
      <label className={label}>
        {t("place.note")}
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={200} />
      </label>
      <Button variant="primary" onClick={send} disabled={!preview}>
        {t("send")}
      </Button>
    </div>
  );
}

function PollForm({ threadId, onDone }: { threadId: string; onDone: () => void }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multi, setMulti] = useState(false);
  const [deadline, setDeadline] = useState("");
  const filled = options.map((o) => o.trim()).filter(Boolean);
  const valid = question.trim() !== "" && filled.length >= 2;
  const send = () => {
    store.sendChatCard(threadId, {
      kind: "poll",
      question: question.trim(),
      options: filled.map((label, i) => ({ id: `o${i + 1}`, label, votes: [] })),
      multi,
      ...(deadline ? { deadline: `${deadline}T23:59:00Z` } : {}),
    });
    onDone();
  };
  return (
    <div className="flex flex-col gap-4">
      <label className={label}>
        {t("poll.question")}
        <Input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={120} autoFocus />
      </label>
      <div className="flex flex-col gap-2">
        <span className="text-small text-muted">{t("poll.options")}</span>
        {options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input value={o} onChange={(e) => setOptions((all) => all.map((x, j) => (j === i ? e.target.value : x)))} maxLength={60} placeholder={t("poll.option", { n: i + 1 })} />
            {options.length > 2 && (
              <button type="button" onClick={() => setOptions((all) => all.filter((_, j) => j !== i))} aria-label={t("poll.removeOption")} className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-ink/5">
                <X aria-hidden className="size-4" />
              </button>
            )}
          </div>
        ))}
        {options.length < 6 && (
          <PanelCapsule onClick={() => setOptions((all) => [...all, ""])} className="self-start">
            <Plus aria-hidden className="mr-1 size-4" />
            {t("poll.addOption")}
          </PanelCapsule>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-body text-ink">{t("poll.multiLabel")}</span>
        <Switch on={multi} label={t("poll.multiLabel")} onChange={setMulti} />
      </div>
      <label className={label}>
        {t("poll.deadline")}
        <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      </label>
      <Button variant="primary" onClick={send} disabled={!valid}>
        {t("send")}
      </Button>
    </div>
  );
}

/**
 * Split a cost (CLAUDE.md "Payment-Karte als Status-Karte"): what for, the amount and its currency, who paid it, who shares it (everyone by
 * default), equally or with individual amounts. The money moves outside Simpulo – the card only keeps track.
 */
function CostForm({ threadId, onDone }: { threadId: string; onDone: () => void }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const stay = useHouseOf(threadId);
  const thread = store.threads.find((th) => th.id === threadId);
  const me = store.currentUserId ?? "";
  const people = (thread?.participantIds ?? []).flatMap((id) => store.users.find((u) => u.id === id) ?? []);
  const currencies = [...new Set([stay?.currency ?? "EUR", "EUR", "USD"])];
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(currencies[0]);
  const [paidBy, setPaidBy] = useState(me);
  const [withIds, setWithIds] = useState<string[]>(() => people.map((u) => u.id));
  const [mode, setMode] = useState<"equal" | "individual">("equal");
  const [parts, setParts] = useState<Record<string, string>>({});
  const total = Number(amount);
  const equal = withIds.length > 0 ? Math.round((total / withIds.length) * 100) / 100 : 0;
  const split = withIds.map((userId) => ({ userId, amount: mode === "equal" ? equal : Number(parts[userId] ?? 0) }));
  const valid = title.trim() !== "" && Number.isFinite(total) && total > 0 && withIds.length > 0 && (mode === "equal" || split.every((x) => Number.isFinite(x.amount) && x.amount >= 0));
  const send = () => {
    store.sendChatCard(threadId, { kind: "cost", title: title.trim(), amount: total, currency, paidBy, split, settled: [] });
    onDone();
  };
  const name = (id: string) => (id === me ? t("payment.you") : (people.find((u) => u.id === id)?.name.split(" ")[0] ?? id));
  return (
    <div className="flex flex-col gap-4">
      <label className={label}>
        {t("cost.title")}
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("cost.titlePlaceholder")} maxLength={60} autoFocus />
      </label>
      <div className="flex gap-3">
        <label className={cn(label, "flex-1")}>
          {t("cost.amount")}
          <Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" />
        </label>
        <div className={label}>
          {t("cost.currency")}
          <div className="flex gap-1.5">
            {currencies.map((c) => (
              <PanelCapsule key={c} on={currency === c} onClick={() => setCurrency(c)}>
                {c}
              </PanelCapsule>
            ))}
          </div>
        </div>
      </div>
      <div className={label}>
        {t("cost.paidBy")}
        <div className="flex flex-wrap gap-1.5">
          {people.map((u) => (
            <PanelCapsule key={u.id} on={paidBy === u.id} onClick={() => setPaidBy(u.id)}>
              {name(u.id)}
            </PanelCapsule>
          ))}
        </div>
      </div>
      <div className={label}>
        {t("cost.with")}
        <div className="flex flex-wrap gap-1.5">
          {people.map((u) => {
            const on = withIds.includes(u.id);
            return (
              <PanelCapsule key={u.id} on={on} aria-pressed={on} onClick={() => setWithIds(on ? withIds.filter((id) => id !== u.id) : [...withIds, u.id])}>
                {name(u.id)}
              </PanelCapsule>
            );
          })}
        </div>
      </div>
      <div className={label}>
        {t("cost.mode")}
        <div className="flex gap-1.5">
          <PanelCapsule on={mode === "equal"} onClick={() => setMode("equal")}>
            {t("cost.equal")}
          </PanelCapsule>
          <PanelCapsule on={mode === "individual"} onClick={() => setMode("individual")}>
            {t("cost.individual")}
          </PanelCapsule>
        </div>
      </div>
      {mode === "individual" && (
        <div className="flex flex-col gap-2">
          {withIds.map((id) => (
            <label key={id} className="flex items-center gap-3 text-body text-ink">
              <span className="w-24 shrink-0 truncate">{name(id)}</span>
              <Input value={parts[id] ?? ""} onChange={(e) => setParts({ ...parts, [id]: e.target.value.replace(/[^\d.]/g, "") })} inputMode="decimal" />
            </label>
          ))}
        </div>
      )}
      <p className="text-small text-muted">{t("cost.outside")}</p>
      <Button variant="primary" onClick={send} disabled={!valid}>
        {t("send")}
      </Button>
    </div>
  );
}

function CheckinForm({ threadId, onDone }: { threadId: string; onDone: () => void }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const stay = useHouseOf(threadId);
  const p = stay?.practical;
  const [address, setAddress] = useState(p?.address ?? "");
  const [time, setTime] = useState("");
  const [access, setAccess] = useState(p?.checkIn ?? "");
  const [bring, setBring] = useState(p?.bring ?? "");
  const valid = [address, time, access, bring].some((v) => v.trim());
  const send = () => {
    if (!stay) return;
    const clean = (v: string) => v.trim() || undefined;
    store.sendChatCard(threadId, { kind: "checkin", address: clean(address), time: clean(time), access: clean(access), bring: clean(bring), gotIt: [] });
    // The same fields as Plan › Practical and the host task "Check-in info".
    store.setPractical(stay.id, { address: clean(address), checkIn: [time.trim(), access.trim()].filter(Boolean).join("\n") || undefined, bring: clean(bring) });
    onDone();
  };
  return (
    <div className="flex flex-col gap-4">
      <label className={label}>
        {t("checkin.address")}
        <Input value={address} onChange={(e) => setAddress(e.target.value)} autoFocus />
      </label>
      <label className={label}>
        {t("checkin.time")}
        <Input value={time} onChange={(e) => setTime(e.target.value)} placeholder={t("checkin.timePlaceholder")} />
      </label>
      <label className={label}>
        {t("checkin.access")}
        <Textarea value={access} onChange={(e) => setAccess(e.target.value)} rows={2} />
      </label>
      <label className={label}>
        {t("checkin.bring")}
        <Textarea value={bring} onChange={(e) => setBring(e.target.value)} rows={2} />
      </label>
      <Button variant="primary" onClick={send} disabled={!valid}>
        {t("send")}
      </Button>
    </div>
  );
}

function useHouseOf(threadId: string) {
  const store = useStore();
  const thread = store.threads.find((x) => x.id === threadId);
  return store.stays.find((s) => s.id === thread?.houseId);
}

/** "Plan a House together" (CLAUDE.md "Direktnachrichten"): optional place and month, then the card goes to the chat. */
function PlanForm({ threadId, onDone }: { threadId: string; onDone: () => void }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const [place, setPlace] = useState("");
  const [month, setMonth] = useState("");
  const send = () => {
    store.sendChatCard(threadId, { kind: "plan", ...(place.trim() ? { place: place.trim() } : {}), ...(month ? { month } : {}) });
    onDone();
  };
  return (
    <div className="flex flex-col gap-4" data-plan-form>
      <p className="text-body text-muted">{t("plan.formText")}</p>
      <label className={label}>
        {t("plan.place")}
        <Input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={60} placeholder={t("plan.placePlaceholder")} />
      </label>
      <label className={label}>
        {t("plan.month")}
        <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </label>
      <Button variant="primary" onClick={send}>
        {t("send")}
      </Button>
    </div>
  );
}
