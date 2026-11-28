"use client";

import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/ActionButton";
import { Input, Textarea } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { previewForUrl } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { ChatCard } from "@/lib/types";
import { addDays } from "@/lib/utils";

export type ChatCardKind = ChatCard["kind"];

/**
 * The short form behind "+" (CLAUDE.md "Chat-Karten"): one sheet per kind – a place (link → preview, price per person, note; `parentId`: a
 * counter-proposal), a poll (question, 2–6 options, single/multiple, a deadline), a payment request (per person, deadline) and the check-in
 * info (address, time, access, what to bring – it also fills Plan › Practical). Sending adds the card to the chat.
 */
export function ChatCardSheet({ kind, threadId, parentId, open, onClose }: { kind: ChatCardKind; threadId: string; parentId?: string; open: boolean; onClose: () => void }) {
  const t = useTranslations("messages.thread.cards");
  return (
    <Sheet open={open} onClose={onClose} title={parentId ? t("place.suggest") : t(`new.${kind}`)}>
      {open && (kind === "place" ? <PlaceForm threadId={threadId} parentId={parentId} onDone={onClose} /> : kind === "poll" ? <PollForm threadId={threadId} onDone={onClose} /> : kind === "payment" ? <PaymentForm threadId={threadId} onDone={onClose} /> : <CheckinForm threadId={threadId} onDone={onClose} />)}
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
  const preview = valid ? previewForUrl(url.trim()) : null;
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
      {preview && (
        <div className="flex items-center gap-3 rounded-2xl bg-(--fill) p-3">
          {/* A local mock photo – no next/image needed for the preview. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview.imageUrl && <img src={preview.imageUrl} alt="" className="size-12 rounded-xl object-cover" />}
          <span className="min-w-0">
            <span className="block truncate text-body font-semibold text-ink">{preview.title}</span>
            <span className="block truncate text-small text-muted">{preview.domain}</span>
          </span>
        </div>
      )}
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

function PaymentForm({ threadId, onDone }: { threadId: string; onDone: () => void }) {
  const t = useTranslations("messages.thread.cards");
  const store = useStore();
  const stay = useHouseOf(threadId);
  const share = store.payments.find((p) => p.stayId === stay?.id)?.total;
  const [amount, setAmount] = useState(share ? String(Math.round(share)) : "");
  const [deadline, setDeadline] = useState(() => addDays(new Date().toISOString().slice(0, 10), 2));
  const n = Number(amount);
  const valid = Number.isFinite(n) && n > 0 && deadline !== "";
  const send = () => {
    store.sendChatCard(threadId, { kind: "payment", amountPerPerson: n, currency: stay?.currency ?? "EUR", deadline: `${deadline}T23:59:00Z` });
    onDone();
  };
  return (
    <div className="flex flex-col gap-4">
      <label className={label}>
        {t("payment.amount", { currency: stay?.currency ?? "EUR" })}
        <Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" autoFocus />
      </label>
      <label className={label}>
        {t("payment.deadline")}
        <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      </label>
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
