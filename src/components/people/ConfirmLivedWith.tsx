"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useToast } from "@/components/ui/Toast";
import { shortNameOf } from "@/lib/shortName";
import { isBlocked, livedWithFor, settingsOf, useStore, type LivedWithEntry } from "@/lib/store";
import { cn, firstName } from "@/lib/utils";

/**
 * Housemates still waiting for your "yes, we lived together" (CLAUDE.md "Netzwerk – Navigation vereinfacht"): everyone from a past House you
 * haven't confirmed yet – without the blocked and the ones you removed ("Not me").
 */
export function useToConfirm(): LivedWithEntry[] {
  const store = useStore();
  const me = store.currentUserId;
  if (!me) return [];
  const removed = new Set(settingsOf(store.users.find((u) => u.id === me)).removedPeopleIds ?? []);
  const confirmedByMe = (other: string) => store.livedWith.some((l) => l.userId === me && l.otherUserId === other && l.confirmedAt);
  return livedWithFor(store, me).filter((e) => !confirmedByMe(e.user.id) && !removed.has(e.user.id) && !isBlocked(store, e.user.id));
}

/** One question: the face, "{Name} lived with you in {House}?", Confirm · Not me ("Not me" removes them silently). */
function ConfirmItem({ entry }: { entry: LivedWithEntry }) {
  const t = useTranslations("people.confirm");
  const store = useStore();
  const showToast = useToast();
  return (
    <li data-confirm-item className="flex flex-wrap items-center gap-3">
      <PersonPhoto src={entry.user.photos[0]} alt="" size={40} className="size-10 shrink-0" />
      <p className="min-w-0 flex-1 basis-60 text-body text-ink">{t("question", { name: firstName(entry.user), house: shortNameOf(entry.house) })}</p>
      <span className="flex gap-2">
        <PanelCapsule on onClick={() => (store.confirmLivedWith(entry.user.id), showToast(t("confirmed", { name: firstName(entry.user) })))}>
          {t("confirm")}
        </PanelCapsule>
        <PanelCapsule onClick={() => store.removePerson(entry.user.id)}>{t("notMe")}</PanelCapsule>
      </span>
    </li>
  );
}

/**
 * Your people, on top (white): one open question as its line; several – "{n} to confirm" with the faces, unfolding to all of them. No window.
 */
export function ConfirmRow({ className }: { className?: string }) {
  const t = useTranslations("people.confirm");
  const entries = useToConfirm();
  const [open, setOpen] = useState(false);
  if (entries.length === 0) return null;
  return (
    <section data-confirm-row aria-label={t("label")} className={cn("rounded-(--card-radius) bg-surface p-5", className)}>
      {entries.length === 1 ? (
        <ul>
          <ConfirmItem entry={entries[0]} />
        </ul>
      ) : (
        <>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
            <span className="flex shrink-0 -space-x-2">
              {entries.slice(0, 4).map((e) => (
                <PersonPhoto key={e.user.id} src={e.user.photos[0]} alt="" size={32} className="size-8 ring-2 ring-surface" />
              ))}
            </span>
            <span className="flex-1 text-body font-semibold text-ink">{t("count", { count: entries.length })}</span>
            <ChevronDown aria-hidden className={cn("size-5 text-muted transition-transform duration-150", open && "rotate-180")} />
          </button>
          {open && (
            <ul className="mt-4 flex flex-col gap-3">
              {entries.map((e) => (
                <ConfirmItem key={e.user.id} entry={e} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

/** The profile's Your people card, compact: "1 to confirm · Tom" and "Confirm" (the first one waiting). */
export function ConfirmLine() {
  const t = useTranslations("people.confirm");
  const store = useStore();
  const entries = useToConfirm();
  if (entries.length === 0) return null;
  const first = entries[0];
  return (
    <div data-confirm-line className="flex items-center gap-2 rounded-2xl bg-(--fill) py-1.5 pl-3 pr-1.5">
      <span className="min-w-0 flex-1 truncate text-small text-ink">{t("compact", { count: entries.length, name: firstName(first.user) })}</span>
      <button
        type="button"
        // Inside the Your people card (a link as a whole): confirming doesn't follow the card.
        onClick={(e) => {
          e.stopPropagation();
          store.confirmLivedWith(first.user.id);
        }}
        onKeyDown={(e) => e.stopPropagation()} className="h-8 shrink-0 rounded-full bg-ink px-3 text-small font-semibold text-inverse transition-opacity hover:opacity-85">
        {t("confirm")}
      </button>
    </div>
  );
}
