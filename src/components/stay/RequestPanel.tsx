"use client";

// The request as a panel (CLAUDE.md "Buchen in der Kopfleisten-Mitte"): right under "Request to join" in the header, the Explore filter's
// glass (half see-through, the blur only in the panel, radius 24) – no full screen, no blur of the page; a click outside or Escape closes it.
// "Who's coming?" (Me fixed, Your people as chips, "Invite by link"; the spots follow, at most the free ones), "Note for {Host} · optional"
// (two template chips and the field, 300), one line about money ("{n} spots · nothing charged until {Host} accepts · then 20 % deposit,
// free to cancel for 48h"), "Send request →" – then a short confirmation.
import { Check, Link2, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Anchored } from "@/components/ui/Anchored";
import { buttonStyles } from "@/components/ui/ActionButton";
import { Textarea } from "@/components/ui/Input";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useToast } from "@/components/ui/Toast";
import { CHECKOUT_POLICY } from "@/config/checkout";
import { copyText } from "@/lib/clipboard";
import { shareUrl } from "@/lib/growth";
import { findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { useYourPeople } from "@/lib/useYourPeople";
import { cn, firstName } from "@/lib/utils";

/** What the panel sends: the note and the people coming along (Your people's ids); `done` once it went out. */
export type RequestPanelSend = (input: { message: string; friends: string[] }, done: () => void) => void;

const NOTE_MAX = 300;
/** How long the confirmation stays before the panel closes. */
const CONFIRM_MS = 2200;

export function RequestPanel({ stay, anchor, left, onSend, onClose }: { stay: Stay; anchor: RefObject<HTMLElement | null>; left: number; onSend: RequestPanelSend; onClose: () => void }) {
  const t = useTranslations("house.page.requestPanel");
  const store = useStore();
  const showToast = useToast();
  const host = findUser(store, stay.hostId);
  const hostName = host ? firstName(host) : "";
  const people = useYourPeople().filter((p) => p.user.id !== stay.hostId);
  const [friends, setFriends] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panel.current?.contains(target) || anchor.current?.contains(target)) return;
      latestClose.current();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && latestClose.current();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [anchor]);
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => latestClose.current(), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [sent]);

  const spots = 1 + friends.length;
  const room = Math.max(0, left - 1);
  const toggle = (id: string) => setFriends((f) => (f.includes(id) ? f.filter((x) => x !== id) : f.length < room ? [...f, id] : f));
  const inviteByLink = async () => {
    try {
      await copyText(shareUrl(`/house/${stay.slug}`, { refUserId: store.currentUserId, channel: "copy" }));
      showToast(t("linkCopied"));
    } catch {
      showToast(t("linkFailed"));
    }
  };
  const templates = [t("templates.excited", { host: hostName }), t("templates.question", { host: hostName })];
  const chip = "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-small transition-colors duration-150";

  return (
    <Anchored anchor={anchor} ref={panel} align="end" className="z-50">
      <div data-request-panel role="dialog" aria-label={t("title")} className="w-[min(440px,calc(100vw-32px))] rounded-3xl border border-line bg-(--panel-solid) p-5 text-ink shadow-(--panel-solid-shadow) backdrop-blur-[8px]">
        {sent ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center" role="status">
            <span className="grid size-11 place-items-center rounded-full bg-(--brand-action-fill) text-white">
              <Check aria-hidden className="size-5" strokeWidth={2.5} />
            </span>
            <p className="text-h3 text-ink">{t("sentTitle")}</p>
            <p className="text-small text-muted">{t("sentText", { host: hostName })}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <section>
              <h3 className="mb-2 text-small font-semibold text-ink">{t("who")}</h3>
              <div className="flex flex-wrap gap-2">
                <span className={cn(chip, "bg-ink text-inverse font-semibold")}>
                  <Check aria-hidden className="size-3.5" />
                  {t("me")}
                </span>
                {people.map(({ user }) => {
                  const on = friends.includes(user.id);
                  const disabled = !on && friends.length >= room;
                  return (
                    <button key={user.id} type="button" aria-pressed={on} disabled={disabled} onClick={() => toggle(user.id)} className={cn(chip, "pl-1", on ? "bg-ink font-semibold text-inverse" : "bg-(--fill) text-ink hover:bg-ink/10", disabled && "opacity-40")}>
                      <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={28} className="size-7" />
                      {on ? <Check aria-hidden className="size-3.5" /> : <Plus aria-hidden className="size-3.5" />}
                      {firstName(user)}
                    </button>
                  );
                })}
                <button type="button" onClick={inviteByLink} className={cn(chip, "border border-dashed border-ink/25 text-muted hover:text-ink")}>
                  <Link2 aria-hidden className="size-4" />
                  {t("inviteLink")}
                </button>
              </div>
            </section>
            <section>
              <h3 className="mb-2 text-small font-semibold text-ink">{t("note", { host: hostName })}</h3>
              <div className="mb-2 flex flex-wrap gap-2">
                {templates.map((line) => (
                  <button key={line} type="button" onClick={() => setNote(line.slice(0, NOTE_MAX))} className={cn(chip, "h-8 bg-(--fill) text-ink hover:bg-ink/10")}>
                    {line}
                  </button>
                ))}
              </div>
              <Textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))} rows={3} maxLength={NOTE_MAX} placeholder={t("notePlaceholder", { host: hostName })} aria-label={t("note", { host: hostName })} className="min-h-0 resize-none" />
              <p className="mt-1 text-right text-small text-muted tabular-nums">{note.length} / {NOTE_MAX}</p>
            </section>
            <p className="text-small text-muted">{t("money", { spots, host: hostName, deposit: CHECKOUT_POLICY.depositPercent, hours: CHECKOUT_POLICY.fullRefundHours })}</p>
            <button type="button" onClick={() => onSend({ message: note, friends }, () => setSent(true))} className={cn(buttonStyles("brand", "md"), "w-full")} data-preview-action>
              {t("send")} →
            </button>
          </div>
        )}
      </div>
    </Anchored>
  );
}
